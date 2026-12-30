import json
import tempfile
from datetime import timedelta
from io import BytesIO, StringIO
from unittest import mock
from urllib.error import HTTPError, URLError

from django.core.cache import cache
from django.core.management import CommandError, call_command
from django.db import IntegrityError, connection, models, transaction
from django.db.migrations.executor import MigrationExecutor
from django.test import TestCase, TransactionTestCase, override_settings
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient, APITestCase
from rest_framework import status
from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from .models import (
    Ingredient, Recipe, RecipeIngredient, IngredientCategory,
    Menu, MenuItem, Order, BuyListItem,
)
from .starter_bar import DRINKS, INGREDIENTS as STARTER_INGREDIENTS
from .video_link import video_id


class AuthenticatedAPITestCase(APITestCase):
    """Base class for API tests that write.

    The API is default-deny (IsAuthenticated), so every call to an owner-facing endpoint
    has to act as a signed-in user. Authenticating here
    keeps that concern in one place, and means anonymous behaviour is asserted
    deliberately in AnonymousAccessTests rather than relied on by accident everywhere
    else. When ownership lands in task 8.0 this is where the owning user comes from.
    """

    def setUp(self):
        super().setUp()
        # No password: force_authenticate bypasses the login path entirely, and hashing one
        # per test added ~9s to the suite for nothing.
        self.user = get_user_model().objects.create_user(
            username='tester',
            email='tester@example.com',
        )
        self.client.force_authenticate(user=self.user)


class IngredientAPITests(AuthenticatedAPITestCase):
    """Test cases for Ingredient API endpoints."""

    def setUp(self):
        """Set up test data."""
        super().setUp()
        self.ingredient1 = Ingredient.objects.create(owner=self.user, name='Gin')
        self.ingredient2 = Ingredient.objects.create(owner=self.user, name='Vermouth')
        self.ingredient3 = Ingredient.objects.create(owner=self.user, name='Lemon Juice')

    def test_list_ingredients(self):
        """Test GET /api/ingredients/ returns all ingredients."""
        url = '/api/ingredients/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 3)
        self.assertEqual(response.data[0]['name'], 'Gin')
        self.assertEqual(response.data[1]['name'], 'Lemon Juice')  # Ordered by name
        self.assertEqual(response.data[2]['name'], 'Vermouth')

    def test_a_color_can_be_chosen_and_taken_back(self):
        url = f'/api/ingredients/{self.ingredient1.id}/'
        self.assertEqual(self.client.get(url).data['color'], '')
        for color in ('blue', ''):
            with self.subTest(color=color):
                response = self.client.patch(url, {'color': color}, format='json')
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.ingredient1.refresh_from_db()
                self.assertEqual(self.ingredient1.color, color)

    def test_an_unknown_color_is_refused(self):
        response = self.client.patch(f'/api/ingredients/{self.ingredient1.id}/', {'color': 'plaid'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_list_counts_the_recipes_each_ingredient_is_in(self):
        for name in ('Martini', 'Gimlet'):
            recipe = Recipe.objects.create(owner=self.user, name=name)
            RecipeIngredient.objects.create(recipe=recipe, ingredient=self.ingredient1, amount=2, unit='oz')
        response = self.client.get('/api/ingredients/')
        counts = {row['name']: row['recipe_count'] for row in response.data}
        self.assertEqual(counts, {'Gin': 2, 'Lemon Juice': 0, 'Vermouth': 0})

    def test_the_list_takes_the_same_queries_however_many_ingredients(self):
        category = IngredientCategory.objects.create(owner=self.user, name='Spirits')
        Ingredient.objects.filter(owner=self.user).update(category=category)
        with self.assertNumQueries(1):  # one query, whatever the number of ingredients
            self.client.get('/api/ingredients/')
        for i in range(10):
            Ingredient.objects.create(owner=self.user, name=f'Extra {i}', category=category)
        with self.assertNumQueries(1):
            self.client.get('/api/ingredients/')

    def test_an_update_returns_the_recipe_count(self):
        recipe = Recipe.objects.create(owner=self.user, name='Martini')
        RecipeIngredient.objects.create(recipe=recipe, ingredient=self.ingredient1, amount=2, unit='oz')
        response = self.client.patch(f'/api/ingredients/{self.ingredient1.id}/', {'stock_level': 25}, format='json')
        self.assertEqual(response.data['recipe_count'], 1)

    def test_ingredients_inside_a_recipe_come_without_a_count(self):
        recipe = Recipe.objects.create(owner=self.user, name='Martini')
        RecipeIngredient.objects.create(recipe=recipe, ingredient=self.ingredient1, amount=2, unit='oz')
        response = self.client.get(f'/api/recipes/{recipe.id}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn('recipe_count', response.data['ingredients'][0]['ingredient'])

    def test_create_ingredient(self):
        """Test POST /api/ingredients/ creates a new ingredient."""
        url = '/api/ingredients/'
        data = {'name': 'Bitters'}
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], 'Bitters')
        self.assertTrue(Ingredient.objects.filter(name='Bitters').exists())

    def test_create_ingredient_duplicate_name(self):
        """Test that creating an ingredient with duplicate name fails."""
        url = '/api/ingredients/'
        data = {'name': 'Gin'}  # Already exists
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_retrieve_ingredient(self):
        """Test GET /api/ingredients/{id}/ returns a single ingredient."""
        url = f'/api/ingredients/{self.ingredient1.id}/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], self.ingredient1.id)
        self.assertEqual(response.data['name'], 'Gin')

    def test_retrieve_ingredient_not_found(self):
        """Test GET /api/ingredients/{id}/ returns 404 for non-existent ingredient."""
        url = '/api/ingredients/999/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_update_ingredient_name(self):
        """Test PATCH /api/ingredients/{id}/ updates ingredient name."""
        url = f'/api/ingredients/{self.ingredient1.id}/'
        data = {'name': 'Updated Gin'}
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Updated Gin')
        
        # Verify in database
        self.ingredient1.refresh_from_db()
        self.assertEqual(self.ingredient1.name, 'Updated Gin')

    def test_update_ingredient_name_duplicate(self):
        """Test that updating ingredient name to duplicate name fails."""
        url = f'/api/ingredients/{self.ingredient1.id}/'
        data = {'name': 'Vermouth'}  # Already exists (ingredient2)
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_delete_ingredient(self):
        """Test DELETE /api/ingredients/{id}/ deletes an ingredient."""
        ingredient_id = self.ingredient1.id
        url = f'/api/ingredients/{ingredient_id}/'
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Ingredient.objects.filter(id=ingredient_id).exists())

    def test_delete_ingredient_used_in_recipes(self):
        """Test that deleting an ingredient used in recipes deletes the ingredient and related RecipeIngredients."""
        # Create a recipe using ingredient1
        recipe = Recipe.objects.create(owner=self.user, name='Test Recipe')
        RecipeIngredient.objects.create(
            recipe=recipe,
            ingredient=self.ingredient1,
            amount=2.0,
            unit='oz'
        )
        
        ingredient_id = self.ingredient1.id
        recipe_ingredient_id = RecipeIngredient.objects.get(
            recipe=recipe,
            ingredient=self.ingredient1
        ).id
        
        url = f'/api/ingredients/{ingredient_id}/'
        response = self.client.delete(url)
        
        # Should succeed (CASCADE delete)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Ingredient.objects.filter(id=ingredient_id).exists())
        # RecipeIngredient should also be deleted
        self.assertFalse(RecipeIngredient.objects.filter(id=recipe_ingredient_id).exists())
        # Recipe should still exist
        self.assertTrue(Recipe.objects.filter(id=recipe.id).exists())


class RecipeAPITests(AuthenticatedAPITestCase):
    """Test cases for Recipe API endpoints."""

    def setUp(self):
        """Set up test data."""
        super().setUp()
        self.gin = Ingredient.objects.create(owner=self.user, name='Gin')
        self.vermouth = Ingredient.objects.create(owner=self.user, name='Vermouth')
        self.lemon = Ingredient.objects.create(owner=self.user, name='Lemon Juice')
        
        self.recipe = Recipe.objects.create(
            owner=self.user,
            name='Martini',
            notes='Stir with ice',
            garnish='Olive'
        )
        RecipeIngredient.objects.create(
            recipe=self.recipe,
            ingredient=self.gin,
            amount=2.0,
            unit='oz'
        )
        RecipeIngredient.objects.create(
            recipe=self.recipe,
            ingredient=self.vermouth,
            amount=0.5,
            unit='oz'
        )

    def test_list_recipes(self):
        """Test GET /api/recipes/ returns all recipes."""
        url = '/api/recipes/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['name'], 'Martini')
        self.assertEqual(len(response.data[0]['ingredients']), 2)

    def test_a_color_is_saved_kept_and_taken_back(self):
        created = self.client.post(
            '/api/recipes/', {'name': 'Aviation', 'color': 'berry', 'ingredients': []}, format='json',
        )
        self.assertEqual(created.status_code, status.HTTP_201_CREATED)
        url = f"/api/recipes/{created.data['id']}/"
        for change, expected in [({'name': 'Blue Moon'}, 'berry'), ({'color': 'blue'}, 'blue'), ({'color': ''}, '')]:
            with self.subTest(change=change):
                self.client.patch(url, change, format='json')
                self.assertEqual(self.client.get(url).data['color'], expected)

    def test_an_unknown_color_is_refused(self):
        response = self.client.patch(f'/api/recipes/{self.recipe.id}/', {'color': 'plaid'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_a_garnish_picture_is_saved_kept_and_taken_back(self):
        url = f'/api/recipes/{self.recipe.id}/'
        self.assertEqual(self.client.get(url).data['garnish_art'], '')
        for change, expected in [
            ({'garnish_art': 'cherry'}, 'cherry'), ({'garnish': 'Lime wheel'}, 'cherry'),
            ({'garnish_art': 'none'}, 'none'), ({'garnish_art': ''}, ''),
        ]:
            with self.subTest(change=change):
                self.assertEqual(self.client.patch(url, change, format='json').status_code, status.HTTP_200_OK)
                self.assertEqual(self.client.get(url).data['garnish_art'], expected)
        response = self.client.patch(url, {'garnish_art': 'umbrella'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_list_recipes_with_ingredients_nested(self):
        """Test that recipe list includes nested ingredient data."""
        url = '/api/recipes/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        recipe_data = response.data[0]
        self.assertIn('ingredients', recipe_data)
        self.assertEqual(len(recipe_data['ingredients']), 2)
        
        # Check nested ingredient structure
        first_ingredient = recipe_data['ingredients'][0]
        self.assertIn('ingredient', first_ingredient)
        self.assertIn('amount', first_ingredient)
        self.assertIn('unit', first_ingredient)
        self.assertIn('name', first_ingredient['ingredient'])

    def test_filter_recipes_by_ingredient(self):
        """Test GET /api/recipes/?ingredient={id} filters recipes by ingredient."""
        # Create another recipe without gin
        recipe2 = Recipe.objects.create(owner=self.user, name='Whiskey Sour')
        RecipeIngredient.objects.create(
            recipe=recipe2,
            ingredient=self.lemon,
            amount=1.0,
            unit='oz'
        )
        
        url = f'/api/recipes/?ingredient={self.gin.id}'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['name'], 'Martini')

    def test_create_recipe_with_ingredients(self):
        """Test POST /api/recipes/ creates a recipe with ingredients."""
        url = '/api/recipes/'
        data = {
            'name': 'Negroni',
            'notes': 'Stir all ingredients',
            'garnish': 'Orange peel',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 1.0,
                    'unit': 'oz'
                },
                {
                    'ingredient_id': self.vermouth.id,
                    'amount': 1.0,
                    'unit': 'oz'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], 'Negroni')
        self.assertEqual(len(response.data['ingredients']), 2)
        
        # Verify recipe was created in database
        recipe = Recipe.objects.get(name='Negroni')
        self.assertEqual(recipe.recipe_ingredients.count(), 2)

    def test_create_recipe_without_ingredients(self):
        """Test that creating a recipe without ingredients is allowed."""
        url = '/api/recipes/'
        data = {
            'name': 'Simple Recipe',
            'ingredients': []
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], 'Simple Recipe')
        self.assertEqual(len(response.data['ingredients']), 0)

    def test_create_recipe_with_invalid_amount(self):
        """Test that creating a recipe with amount <= 0 fails validation."""
        url = '/api/recipes/'
        data = {
            'name': 'Invalid Recipe',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 0,  # Invalid: must be > 0
                    'unit': 'oz'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_create_recipe_with_negative_amount(self):
        """Test that creating a recipe with negative amount fails validation."""
        url = '/api/recipes/'
        data = {
            'name': 'Invalid Recipe',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': -1.0,  # Invalid: must be > 0
                    'unit': 'oz'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_retrieve_recipe(self):
        """Test GET /api/recipes/{id}/ returns a single recipe with ingredients."""
        url = f'/api/recipes/{self.recipe.id}/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Martini')
        self.assertEqual(response.data['notes'], 'Stir with ice')
        self.assertEqual(response.data['garnish'], 'Olive')
        self.assertEqual(len(response.data['ingredients']), 2)

    def test_update_recipe(self):
        """Test PATCH /api/recipes/{id}/ updates a recipe."""
        url = f'/api/recipes/{self.recipe.id}/'
        data = {
            'name': 'Dry Martini',
            'notes': 'Extra dry'
        }
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Dry Martini')
        self.assertEqual(response.data['notes'], 'Extra dry')
        
        # Verify in database
        self.recipe.refresh_from_db()
        self.assertEqual(self.recipe.name, 'Dry Martini')

    def test_update_recipe_ingredients(self):
        """Test that updating recipe ingredients replaces existing ones."""
        url = f'/api/recipes/{self.recipe.id}/'
        data = {
            'ingredients': [
                {
                    'ingredient_id': self.lemon.id,
                    'amount': 1.0,
                    'unit': 'oz'
                }
            ]
        }
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data['ingredients']), 1)
        self.assertEqual(response.data['ingredients'][0]['ingredient']['name'], 'Lemon Juice')
        
        # Verify old ingredients were removed
        self.recipe.refresh_from_db()
        self.assertEqual(self.recipe.recipe_ingredients.count(), 1)

    def test_delete_recipe(self):
        """Test DELETE /api/recipes/{id}/ deletes a recipe."""
        recipe_id = self.recipe.id
        url = f'/api/recipes/{recipe_id}/'
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Recipe.objects.filter(id=recipe_id).exists())
        # RecipeIngredients should also be deleted (CASCADE)
        self.assertEqual(RecipeIngredient.objects.filter(recipe_id=recipe_id).count(), 0)

    def test_recipe_same_ingredient_different_amounts(self):
        """Test that the same ingredient can be used in multiple recipes with different amounts."""
        recipe2 = Recipe.objects.create(owner=self.user, name='Gin and Tonic')
        RecipeIngredient.objects.create(
            recipe=recipe2,
            ingredient=self.gin,
            amount=2.5,  # Different amount
            unit='oz'
        )
        
        # Both recipes should exist
        url = '/api/recipes/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)
        
        # Check that gin appears in both recipes with different amounts
        gin_amounts = []
        for recipe_data in response.data:
            for ri in recipe_data['ingredients']:
                if ri['ingredient']['name'] == 'Gin':
                    gin_amounts.append(ri['amount'])
        
        self.assertEqual(len(gin_amounts), 2)
        self.assertIn(2.0, gin_amounts)
        self.assertIn(2.5, gin_amounts)

    def test_recipe_ingredient_unit_choices(self):
        """Test that only valid unit choices are accepted."""
        url = '/api/recipes/'
        data = {
            'name': 'Test Recipe',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 1.0,
                    'unit': 'invalid_unit'  # Invalid unit
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_an_ingredient_can_be_counted(self):
        """"1 egg" has no measure: it is stored as the unit "whole"."""
        data = {'name': 'Flip', 'ingredients': [{'ingredient_id': self.gin.id, 'amount': 1, 'unit': 'whole'}]}
        response = self.client.post('/api/recipes/', data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['ingredients'][0]['unit'], 'whole')

    def test_create_recipe_with_new_units(self):
        """Test that new unit types (tbsp, drops, spritz, rinse, pinch) work correctly."""
        url = '/api/recipes/'
        
        # Test tbsp
        data = {
            'name': 'Test Recipe with tbsp',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 1.0,
                    'unit': 'tbsp'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['ingredients'][0]['unit'], 'tbsp')
        
        # Test drops
        data = {
            'name': 'Test Recipe with drops',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 2.0,
                    'unit': 'drops'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['ingredients'][0]['unit'], 'drops')
        
        # Test spritz
        data = {
            'name': 'Test Recipe with spritz',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 1.0,
                    'unit': 'spritz'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['ingredients'][0]['unit'], 'spritz')
        
        # Test rinse
        data = {
            'name': 'Test Recipe with rinse',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 1.0,
                    'unit': 'rinse'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['ingredients'][0]['unit'], 'rinse')
        
        # Test pinch
        data = {
            'name': 'Test Recipe with pinch',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 1.0,
                    'unit': 'pinch'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['ingredients'][0]['unit'], 'pinch')

    def test_create_recipe_with_source_url(self):
        """Test that recipes can be created with source_url field."""
        url = '/api/recipes/'
        data = {
            'name': 'Test Recipe with Source',
            'source_url': 'https://www.example.com/recipe',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 2.0,
                    'unit': 'oz'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['source_url'], 'https://www.example.com/recipe')
        
        # Verify in database
        recipe = Recipe.objects.get(name='Test Recipe with Source')
        self.assertEqual(recipe.source_url, 'https://www.example.com/recipe')

    def test_retrieve_recipe_with_source_url(self):
        """Test that source_url is included in recipe retrieval."""
        # Create recipe with source_url
        recipe = Recipe.objects.create(
            owner=self.user,
            name='Test Recipe',
            source_url='https://www.example.com/test'
        )
        RecipeIngredient.objects.create(
            recipe=recipe,
            ingredient=self.gin,
            amount=2.0,
            unit='oz'
        )
        
        url = f'/api/recipes/{recipe.id}/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('source_url', response.data)
        self.assertEqual(response.data['source_url'], 'https://www.example.com/test')

    def test_update_recipe_source_url(self):
        """Test that source_url can be updated."""
        url = f'/api/recipes/{self.recipe.id}/'
        data = {
            'source_url': 'https://www.example.com/updated'
        }
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['source_url'], 'https://www.example.com/updated')
        
        # Verify in database
        self.recipe.refresh_from_db()
        self.assertEqual(self.recipe.source_url, 'https://www.example.com/updated')

    def test_create_recipe_without_source_url(self):
        """Test that source_url is optional when creating recipes."""
        url = '/api/recipes/'
        data = {
            'name': 'Test Recipe No Source',
            'ingredients': [
                {
                    'ingredient_id': self.gin.id,
                    'amount': 2.0,
                    'unit': 'oz'
                }
            ]
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIsNone(response.data.get('source_url'))

    # --- the same ingredient twice, and saving all-or-nothing ---

    def ingredient_names(self, recipe):
        return sorted(recipe.recipe_ingredients.values_list('ingredient__name', flat=True))

    def test_editing_a_recipe_to_list_an_ingredient_twice_is_refused_and_changes_nothing(self):
        """This used to be a 500 that left the Martini with only its gin."""
        response = self.client.patch(f'/api/recipes/{self.recipe.id}/', {
            'name': 'Dirty Martini',
            'ingredients': [
                {'ingredient_id': self.gin.id, 'amount': 2, 'unit': 'oz'},
                {'ingredient_id': self.gin.id, 'amount': 1, 'unit': 'oz'},
                {'ingredient_id': self.vermouth.id, 'amount': 0.5, 'unit': 'oz'},
            ],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            response.data['ingredients'], ['Gin is listed more than once. Combine it into one line.'],
        )
        self.recipe.refresh_from_db()
        self.assertEqual(self.recipe.name, 'Martini')
        self.assertEqual(self.ingredient_names(self.recipe), ['Gin', 'Vermouth'])

    def test_creating_a_recipe_that_lists_an_ingredient_twice_is_refused(self):
        response = self.client.post('/api/recipes/', {
            'name': 'Gin Sour',
            'ingredients': [
                {'ingredient_id': self.gin.id, 'amount': 2, 'unit': 'oz'},
                {'ingredient_id': self.lemon.id, 'amount': 1, 'unit': 'oz'},
                {'ingredient_id': self.gin.id, 'amount': 1, 'unit': 'oz'},
            ],
        }, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('Gin is listed more than once', response.data['ingredients'][0])
        self.assertFalse(Recipe.objects.filter(name='Gin Sour').exists())

    def test_a_failure_part_way_through_an_edit_leaves_the_recipe_as_it_was(self):
        """Any error after the old ingredient rows are deleted must roll the whole save back."""
        real_create = RecipeIngredient.objects.create
        calls = []

        def fail_on_second(**kwargs):
            calls.append(kwargs)
            if len(calls) == 2:
                raise RuntimeError('database went away')
            return real_create(**kwargs)

        with mock.patch.object(RecipeIngredient.objects, 'create', side_effect=fail_on_second):
            with self.assertRaises(RuntimeError):
                self.client.patch(f'/api/recipes/{self.recipe.id}/', {
                    'name': 'Gin Sour',
                    'ingredients': [
                        {'ingredient_id': self.gin.id, 'amount': 2, 'unit': 'oz'},
                        {'ingredient_id': self.lemon.id, 'amount': 1, 'unit': 'oz'},
                    ],
                }, format='json')
        self.recipe.refresh_from_db()
        self.assertEqual(self.recipe.name, 'Martini')
        self.assertEqual(self.ingredient_names(self.recipe), ['Gin', 'Vermouth'])

    def test_a_failure_part_way_through_creating_leaves_no_recipe(self):
        with mock.patch.object(
            RecipeIngredient.objects, 'create', side_effect=RuntimeError('database went away'),
        ):
            with self.assertRaises(RuntimeError):
                self.client.post('/api/recipes/', {
                    'name': 'Gin Sour',
                    'ingredients': [{'ingredient_id': self.gin.id, 'amount': 2, 'unit': 'oz'}],
                }, format='json')
        self.assertFalse(Recipe.objects.filter(name='Gin Sour').exists())


class IngredientCategoryAPITests(AuthenticatedAPITestCase):
    """Test cases for IngredientCategory API endpoints."""

    def setUp(self):
        """Set up test data."""
        super().setUp()
        self.category1 = IngredientCategory.objects.create(owner=self.user, name='Whiskey', notes='Various whiskey types')
        self.category2 = IngredientCategory.objects.create(owner=self.user, name='Gin', notes='Gin category')

    def test_list_categories(self):
        """Test GET /api/categories/ returns all categories."""
        url = '/api/categories/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)
        self.assertEqual(response.data[0]['name'], 'Gin')  # Ordered by name
        self.assertEqual(response.data[1]['name'], 'Whiskey')

    def test_create_category(self):
        """Test POST /api/categories/ creates a new category."""
        url = '/api/categories/'
        data = {'name': 'Vodka', 'notes': 'Vodka category'}
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['name'], 'Vodka')
        self.assertEqual(response.data['notes'], 'Vodka category')
        self.assertTrue(IngredientCategory.objects.filter(name='Vodka').exists())

    def test_create_category_with_auto_create_generic_ingredient(self):
        """Test that creating a category with create_generic_ingredient=True creates generic ingredient."""
        url = '/api/categories/'
        data = {
            'name': 'Rum',
            'notes': 'Rum category',
            'create_generic_ingredient': True
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Check that generic ingredient was created
        generic_ingredient = Ingredient.objects.filter(name='Rum', is_generic=True).first()
        self.assertIsNotNone(generic_ingredient)
        self.assertEqual(generic_ingredient.category.name, 'Rum')
        self.assertTrue(generic_ingredient.is_generic)

    def test_renaming_a_category_renames_its_generic_ingredient(self):
        rum = self.client.post('/api/categories/', {'name': 'Rum'}, format='json').data
        self.client.patch(f"/api/categories/{rum['id']}/", {'name': ' Cane spirits '}, format='json')
        self.assertEqual(Ingredient.objects.get(category_id=rum['id'], is_generic=True).name, 'Cane spirits')

    def test_renaming_a_category_to_an_ingredients_name_leaves_both_ingredients_alone(self):
        rum = self.client.post('/api/categories/', {'name': 'Rum'}, format='json').data
        Ingredient.objects.create(owner=self.user, name='Rhum')
        response = self.client.patch(f"/api/categories/{rum['id']}/", {'name': 'Rhum'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Rhum')
        self.assertEqual(Ingredient.objects.get(category_id=rum['id'], is_generic=True).name, 'Rum')

    def test_create_category_without_auto_create_generic_ingredient(self):
        """Test that creating a category with create_generic_ingredient=False doesn't create generic ingredient."""
        url = '/api/categories/'
        data = {
            'name': 'Tequila',
            'create_generic_ingredient': False
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Check that generic ingredient was NOT created
        generic_ingredient = Ingredient.objects.filter(name='Tequila', is_generic=True).first()
        self.assertIsNone(generic_ingredient)

    def test_create_category_with_existing_ingredient_name(self):
        """Test that creating a category with existing ingredient name links it to category."""
        # Create an ingredient first
        existing_ingredient = Ingredient.objects.create(owner=self.user, name='Brandy')
        
        url = '/api/categories/'
        data = {
            'name': 'Brandy',
            'create_generic_ingredient': True
        }
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        
        # Check that existing ingredient was linked to category and marked as generic
        existing_ingredient.refresh_from_db()
        self.assertIsNotNone(existing_ingredient.category)
        self.assertEqual(existing_ingredient.category.name, 'Brandy')
        self.assertTrue(existing_ingredient.is_generic)

    def test_create_category_duplicate_name(self):
        """Test that creating a category with duplicate name fails."""
        url = '/api/categories/'
        data = {'name': 'Whiskey'}  # Already exists
        response = self.client.post(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_retrieve_category(self):
        """Test GET /api/categories/{id}/ returns a single category."""
        url = f'/api/categories/{self.category1.id}/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['id'], self.category1.id)
        self.assertEqual(response.data['name'], 'Whiskey')
        self.assertEqual(response.data['notes'], 'Various whiskey types')

    def test_retrieve_category_with_ingredients(self):
        """Test that category retrieval includes ingredients."""
        # Create ingredients in category
        ingredient1 = Ingredient.objects.create(owner=self.user, name='Jameson', category=self.category1)
        ingredient2 = Ingredient.objects.create(owner=self.user, name='Red Breast 12', category=self.category1)
        
        url = f'/api/categories/{self.category1.id}/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('ingredients', response.data)
        self.assertEqual(len(response.data['ingredients']), 2)

    def test_retrieve_category_with_generic_ingredient(self):
        """Test that category retrieval includes generic ingredient if it exists."""
        # Create generic ingredient
        generic = Ingredient.objects.create(
            owner=self.user,
            name='Whiskey',
            category=self.category1,
            is_generic=True
        )
        
        url = f'/api/categories/{self.category1.id}/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('generic_ingredient', response.data)
        self.assertIsNotNone(response.data['generic_ingredient'])
        self.assertEqual(response.data['generic_ingredient']['name'], 'Whiskey')

    def test_update_category(self):
        """Test PATCH /api/categories/{id}/ updates a category."""
        url = f'/api/categories/{self.category1.id}/'
        data = {
            'name': 'Scotch Whiskey',
            'notes': 'Updated notes'
        }
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Scotch Whiskey')
        self.assertEqual(response.data['notes'], 'Updated notes')
        
        # Verify in database
        self.category1.refresh_from_db()
        self.assertEqual(self.category1.name, 'Scotch Whiskey')

    def test_update_category_name_updates_generic_ingredient(self):
        """Test that updating category name also updates generic ingredient name."""
        # Create generic ingredient
        generic = Ingredient.objects.create(
            owner=self.user,
            name='Whiskey',
            category=self.category1,
            is_generic=True
        )
        
        url = f'/api/categories/{self.category1.id}/'
        data = {'name': 'Scotch Whiskey'}
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        
        # Check that generic ingredient name was updated
        generic.refresh_from_db()
        self.assertEqual(generic.name, 'Scotch Whiskey')

    def test_delete_category(self):
        """Test DELETE /api/categories/{id}/ deletes a category."""
        category_id = self.category1.id
        url = f'/api/categories/{category_id}/'
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(IngredientCategory.objects.filter(id=category_id).exists())

    def test_delete_category_with_recipes_prevents_deletion(self):
        """Test that deleting a category used in recipes is prevented."""
        # Create ingredient in category
        ingredient = Ingredient.objects.create(owner=self.user, name='Jameson', category=self.category1)
        
        # Create recipe using that ingredient
        recipe = Recipe.objects.create(owner=self.user, name='Irish Coffee')
        RecipeIngredient.objects.create(
            recipe=recipe,
            ingredient=ingredient,
            amount=1.5,
            unit='oz'
        )
        
        url = f'/api/categories/{self.category1.id}/'
        response = self.client.delete(url)
        
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('detail', response.data)
        self.assertIn('used in one or more recipes', response.data['detail'])
        
        # Verify category still exists
        self.assertTrue(IngredientCategory.objects.filter(id=self.category1.id).exists())

    def test_category_ingredients_endpoint(self):
        """Test GET /api/categories/{id}/ingredients/ returns ingredients in category."""
        ingredient1 = Ingredient.objects.create(owner=self.user, name='Jameson', category=self.category1)
        ingredient2 = Ingredient.objects.create(owner=self.user, name='Red Breast 12', category=self.category1)
        ingredient3 = Ingredient.objects.create(owner=self.user, name='Gin', category=self.category2)  # Different category
        
        url = f'/api/categories/{self.category1.id}/ingredients/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)
        ingredient_names = [ing['name'] for ing in response.data]
        self.assertIn('Jameson', ingredient_names)
        self.assertIn('Red Breast 12', ingredient_names)
        self.assertNotIn('Gin', ingredient_names)


class IngredientWithCategoryTests(AuthenticatedAPITestCase):
    """Test cases for Ingredient API with category support."""

    def setUp(self):
        """Set up test data."""
        super().setUp()
        self.category = IngredientCategory.objects.create(owner=self.user, name='Whiskey')
        self.ingredient = Ingredient.objects.create(owner=self.user, name='Jameson', category=self.category)

    def test_ingredient_includes_category(self):
        """Test that ingredient API response includes category information."""
        url = f'/api/ingredients/{self.ingredient.id}/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn('category', response.data)
        self.assertIsNotNone(response.data['category'])
        self.assertEqual(response.data['category']['name'], 'Whiskey')
        self.assertIn('is_generic', response.data)
        self.assertFalse(response.data['is_generic'])

    def test_ingredient_without_category(self):
        """Test that ingredient without category returns null category."""
        ingredient = Ingredient.objects.create(owner=self.user, name='Uncategorized Ingredient')
        url = f'/api/ingredients/{ingredient.id}/'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data['category'])

    def test_update_ingredient_category(self):
        """Test that ingredient category can be updated."""
        new_category = IngredientCategory.objects.create(owner=self.user, name='Rum')
        url = f'/api/ingredients/{self.ingredient.id}/'
        data = {'category_id': new_category.id}
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['category']['name'], 'Rum')
        
        # Verify in database
        self.ingredient.refresh_from_db()
        self.assertEqual(self.ingredient.category.name, 'Rum')

    def test_remove_ingredient_category(self):
        """Test that ingredient category can be removed."""
        url = f'/api/ingredients/{self.ingredient.id}/'
        data = {'category_id': None}
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data['category'])
        
        # Verify in database
        self.ingredient.refresh_from_db()
        self.assertIsNone(self.ingredient.category)

    def test_update_ingredient_name_and_category(self):
        """Test that ingredient name and category can be updated together."""
        new_category = IngredientCategory.objects.create(owner=self.user, name='Rum')
        url = f'/api/ingredients/{self.ingredient.id}/'
        data = {
            'name': 'Updated Jameson',
            'category_id': new_category.id
        }
        response = self.client.patch(url, data, format='json')
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Updated Jameson')
        self.assertEqual(response.data['category']['name'], 'Rum')
        
        # Verify in database
        self.ingredient.refresh_from_db()
        self.assertEqual(self.ingredient.name, 'Updated Jameson')
        self.assertEqual(self.ingredient.category.name, 'Rum')


class RecipeCategoryFilterTests(AuthenticatedAPITestCase):
    """Test cases for recipe filtering by category."""

    def setUp(self):
        """Set up test data."""
        super().setUp()
        self.whiskey_category = IngredientCategory.objects.create(owner=self.user, name='Whiskey')
        self.gin_category = IngredientCategory.objects.create(owner=self.user, name='Gin')
        
        # Create generic ingredients
        self.whiskey_generic = Ingredient.objects.create(
            owner=self.user,
            name='Whiskey',
            category=self.whiskey_category,
            is_generic=True
        )
        self.gin_generic = Ingredient.objects.create(
            owner=self.user,
            name='Gin',
            category=self.gin_category,
            is_generic=True
        )
        
        # Create brand ingredients
        self.jameson = Ingredient.objects.create(owner=self.user, name='Jameson', category=self.whiskey_category)
        self.red_breast = Ingredient.objects.create(owner=self.user, name='Red Breast 12', category=self.whiskey_category)
        self.tanqueray = Ingredient.objects.create(owner=self.user, name='Tanqueray', category=self.gin_category)
        
        # Create recipes
        self.recipe1 = Recipe.objects.create(owner=self.user, name='Irish Coffee')
        RecipeIngredient.objects.create(
            recipe=self.recipe1,
            ingredient=self.jameson,
            amount=1.5,
            unit='oz'
        )
        
        self.recipe2 = Recipe.objects.create(owner=self.user, name='Whiskey Sour')
        RecipeIngredient.objects.create(
            recipe=self.recipe2,
            ingredient=self.whiskey_generic,
            amount=2.0,
            unit='oz'
        )
        
        self.recipe3 = Recipe.objects.create(owner=self.user, name='Gin and Tonic')
        RecipeIngredient.objects.create(
            recipe=self.recipe3,
            ingredient=self.tanqueray,
            amount=2.0,
            unit='oz'
        )

    def test_filter_recipes_by_category(self):
        """Test that filtering recipes by category returns all recipes with ingredients in that category."""
        url = f'/api/recipes/?category={self.whiskey_category.id}'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 2)
        recipe_names = [recipe['name'] for recipe in response.data]
        self.assertIn('Irish Coffee', recipe_names)
        self.assertIn('Whiskey Sour', recipe_names)
        self.assertNotIn('Gin and Tonic', recipe_names)

    def test_filter_recipes_by_category_and_ingredient(self):
        """Test that both category and ingredient filters can be used together."""
        # Create recipe with both whiskey category ingredient and specific ingredient
        recipe4 = Recipe.objects.create(owner=self.user, name='Complex Recipe')
        RecipeIngredient.objects.create(
            recipe=recipe4,
            ingredient=self.jameson,
            amount=1.0,
            unit='oz'
        )
        RecipeIngredient.objects.create(
            recipe=recipe4,
            ingredient=self.tanqueray,
            amount=1.0,
            unit='oz'
        )
        
        # Filter by category and ingredient - should return recipes that match both
        url = f'/api/recipes/?category={self.whiskey_category.id}&ingredient={self.jameson.id}'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        # Should return recipes that have both whiskey category ingredient AND jameson
        recipe_names = [recipe['name'] for recipe in response.data]
        self.assertIn('Irish Coffee', recipe_names)
        self.assertIn('Complex Recipe', recipe_names)

    def test_filter_recipes_by_category_no_matches(self):
        """Test that filtering by category with no matches returns empty list."""
        empty_category = IngredientCategory.objects.create(owner=self.user, name='Empty Category')
        url = f'/api/recipes/?category={empty_category.id}'
        response = self.client.get(url)
        
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 0)


class MenuStatsAPITests(AuthenticatedAPITestCase):
    """Test cases for the per-menu order stats endpoint."""

    def setUp(self):
        super().setUp()
        self.menu = Menu.objects.create(owner=self.user, name='Autumn Equinox')
        self.negroni = Recipe.objects.create(owner=self.user, name='Negroni')
        self.martini = Recipe.objects.create(owner=self.user, name='Espresso Martini')
        self.highball = Recipe.objects.create(owner=self.user, name='Highball', glass='collins')
        for order, recipe in enumerate([self.negroni, self.martini, self.highball]):
            MenuItem.objects.create(menu=self.menu, recipe=recipe, order=order)

    def order(self, recipe, guest, times=1):
        for _ in range(times):
            Order.objects.create(menu=self.menu, recipe=recipe, guest_name=guest)

    def get_stats(self):
        response = self.client.get(f'/api/menus/{self.menu.id}/stats/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        return response.data

    def test_counts_orders_per_drink(self):
        self.order(self.martini, 'Alex', times=3)
        self.order(self.negroni, 'Sam')

        data = self.get_stats()

        self.assertEqual(data['total_orders'], 4)
        counts = {d['name']: d['count'] for d in data['drinks']}
        self.assertEqual(counts['Espresso Martini'], 3)
        self.assertEqual(counts['Negroni'], 1)

    def test_drinks_nobody_ordered_still_appear(self):
        """The whole point of starting from menu.items rather than Order."""
        self.order(self.martini, 'Alex')

        data = self.get_stats()

        names = {d['name'] for d in data['drinks']}
        self.assertIn('Highball', names)
        zero = next(d for d in data['drinks'] if d['name'] == 'Highball')
        self.assertEqual(zero['count'], 0)
        self.assertTrue(zero['on_menu'])
        self.assertEqual(zero['glass'], 'collins')
        self.assertIn('notes', zero)   # a blank glass is worked out from the method
        self.assertEqual((zero['garnish'], zero['garnish_art']), ('', ''))

    def test_each_drink_has_what_its_color_is_worked_out_from(self):
        campari = Ingredient.objects.create(
            owner=self.user, name='Campari', color='pink',
            category=IngredientCategory.objects.create(owner=self.user, name='Amari'),
        )
        RecipeIngredient.objects.create(recipe=self.negroni, ingredient=campari, amount=1, unit='oz')
        Recipe.objects.filter(pk=self.highball.pk).update(color='blue')
        self.order(self.negroni, 'Sam')
        MenuItem.objects.filter(menu=self.menu, recipe=self.negroni).delete()

        drinks = {d['name']: d for d in self.get_stats()['drinks']}

        self.assertEqual(drinks['Highball']['color'], 'blue')
        self.assertEqual(drinks['Negroni']['color'], '')
        line = drinks['Negroni']['ingredients'][0]
        self.assertEqual((line['amount'], line['unit']), (1, 'oz'))
        self.assertEqual(line['ingredient']['color'], 'pink')
        self.assertEqual(line['ingredient']['category']['name'], 'Amari')

    def test_more_drinks_take_no_more_queries(self):
        def queries():
            with CaptureQueriesContext(connection) as captured:
                self.get_stats()
            return len(captured)

        def with_ingredient(name):
            recipe = Recipe.objects.create(owner=self.user, name=name)
            ingredient = Ingredient.objects.create(
                owner=self.user, name=name,
                category=IngredientCategory.objects.create(owner=self.user, name=name),
            )
            RecipeIngredient.objects.create(recipe=recipe, ingredient=ingredient, amount=1, unit='oz')
            MenuItem.objects.create(menu=self.menu, recipe=recipe, order=9)

        with_ingredient('One')
        before = queries()
        with_ingredient('Two')
        with_ingredient('Three')
        self.assertEqual(queries(), before)

    def test_orders_survive_removal_from_menu(self):
        """Orders outlive menu membership and must still reconcile with the total."""
        self.order(self.negroni, 'Sam', times=2)
        MenuItem.objects.filter(menu=self.menu, recipe=self.negroni).delete()

        data = self.get_stats()

        negroni = next(d for d in data['drinks'] if d['name'] == 'Negroni')
        self.assertEqual(negroni['count'], 2)
        self.assertFalse(negroni['on_menu'])
        self.assertEqual(data['total_orders'], 2)

    def test_counts_unique_guests(self):
        self.order(self.martini, 'Alex', times=2)
        self.order(self.negroni, 'Alex')
        self.order(self.negroni, 'Sam')

        data = self.get_stats()

        self.assertEqual(data['unique_guests'], 2)
        self.assertEqual(data['total_orders'], 4)

    def test_guest_breakdown_lists_each_guests_drinks(self):
        self.order(self.martini, 'Alex', times=2)
        self.order(self.negroni, 'Alex')
        self.order(self.highball, 'Sam')

        data = self.get_stats()

        alex = next(g for g in data['guests'] if g['name'] == 'Alex')
        self.assertEqual(alex['count'], 3)
        self.assertEqual(
            [(d['name'], d['count']) for d in alex['drinks']],
            [('Espresso Martini', 2), ('Negroni', 1)],
        )

    def test_guests_sorted_by_count_descending(self):
        self.order(self.martini, 'Sam')
        self.order(self.negroni, 'Alex', times=3)

        data = self.get_stats()

        self.assertEqual([g['name'] for g in data['guests']], ['Alex', 'Sam'])

    def test_ties_break_alphabetically(self):
        """Stable ordering between loads, rather than whatever the DB returns."""
        self.order(self.negroni, 'Sam')
        self.order(self.martini, 'Alex')
        self.order(self.highball, 'Sam')

        data = self.get_stats()

        self.assertEqual(
            [d['name'] for d in data['drinks']],
            ['Espresso Martini', 'Highball', 'Negroni'],
        )

    def test_menu_with_no_orders(self):
        data = self.get_stats()

        self.assertEqual(data['total_orders'], 0)
        self.assertEqual(data['unique_guests'], 0)
        self.assertIsNone(data['first_order_at'])
        self.assertIsNone(data['last_order_at'])
        self.assertEqual(data['guests'], [])
        self.assertEqual(len(data['drinks']), 3)
        self.assertTrue(all(d['count'] == 0 for d in data['drinks']))

    def test_reports_order_time_span(self):
        self.order(self.martini, 'Alex', times=2)

        data = self.get_stats()

        self.assertIsNotNone(data['first_order_at'])
        self.assertIsNotNone(data['last_order_at'])
        self.assertLessEqual(data['first_order_at'], data['last_order_at'])

    def test_orders_on_another_menu_are_excluded(self):
        other = Menu.objects.create(owner=self.user, name='Summer')
        MenuItem.objects.create(menu=other, recipe=self.martini, order=0)
        Order.objects.create(menu=other, recipe=self.martini, guest_name='Someone')
        self.order(self.negroni, 'Alex')

        data = self.get_stats()

        self.assertEqual(data['total_orders'], 1)
        self.assertEqual(data['unique_guests'], 1)


class TwoUserAPITestCase(AuthenticatedAPITestCase):
    """Two accounts with a full set of data each; the client is signed in as `self.user`.

    `mine` and `theirs` hold one row of every kind. Both bars have a "Rum" category with a
    generic "Rum" ingredient in it, because names are unique per owner, not globally.
    """

    def setUp(self):
        super().setUp()
        self.other = get_user_model().objects.create_user(
            username='other',
            email='other@example.com',
        )
        self.mine = self.make_bar(self.user, 'Gin', 'Plymouth Gin', 'Martini', 'Friday Night')
        self.theirs = self.make_bar(self.other, 'Agave', 'Smith & Cross', 'Daiquiri', 'Tiki Night')

    def make_bar(self, owner, category, ingredient, recipe, menu):
        bar = {}
        shared = IngredientCategory.objects.create(owner=owner, name='Rum')
        bar['category'] = IngredientCategory.objects.create(owner=owner, name=category)
        bar['ingredient'] = Ingredient.objects.create(
            owner=owner, name=ingredient, category=bar['category'],
        )
        Ingredient.objects.create(owner=owner, name='Rum', category=shared, is_generic=True)
        bar['recipe'] = Recipe.objects.create(owner=owner, name=recipe)
        RecipeIngredient.objects.create(
            recipe=bar['recipe'], ingredient=bar['ingredient'], amount=2, unit='oz',
        )
        bar['menu'] = Menu.objects.create(owner=owner, name=menu, is_published=True)
        bar['menu_item'] = MenuItem.objects.create(menu=bar['menu'], recipe=bar['recipe'], order=1)
        bar['buy_list_item'] = BuyListItem.objects.create(owner=owner, ingredient=bar['ingredient'])
        return bar

    def detail_urls(self, bar):
        return {
            'category': f"/api/categories/{bar['category'].id}/",
            'ingredient': f"/api/ingredients/{bar['ingredient'].id}/",
            'recipe': f"/api/recipes/{bar['recipe'].id}/",
            'menu': f"/api/menus/{bar['menu'].id}/",
            'buy_list_item': f"/api/buy-list/{bar['buy_list_item'].id}/",
        }


class RecipeMenusTests(TwoUserAPITestCase):
    """A recipe in your library says which of your menus it is on, and nobody else sees that."""

    def test_a_recipe_lists_the_menus_it_is_on_by_name(self):
        second = Menu.objects.create(owner=self.user, name='Autumn')
        MenuItem.objects.create(menu=second, recipe=self.mine['recipe'], order=1)
        expected = [
            {'id': second.id, 'name': 'Autumn'},
            {'id': self.mine['menu'].id, 'name': 'Friday Night'},
        ]
        detail = self.client.get(f"/api/recipes/{self.mine['recipe'].id}/")
        self.assertEqual(detail.data['menus'], expected)
        listed = self.client.get('/api/recipes/')
        row = next(r for r in listed.data if r['id'] == self.mine['recipe'].id)
        self.assertEqual(row['menus'], expected)

    def test_a_recipe_on_no_menu_lists_none(self):
        MenuItem.objects.filter(recipe=self.mine['recipe']).delete()
        response = self.client.get(f"/api/recipes/{self.mine['recipe'].id}/")
        self.assertEqual(response.data['menus'], [])

    def test_listing_recipes_does_not_query_once_per_recipe(self):
        def add_recipes(start):
            for n in range(start, start + 5):
                category = IngredientCategory.objects.create(owner=self.user, name=f'Cat {n}')
                ingredient = Ingredient.objects.create(owner=self.user, name=f'Ing {n}', category=category)
                recipe = Recipe.objects.create(owner=self.user, name=f'Extra {n}')
                RecipeIngredient.objects.create(recipe=recipe, ingredient=ingredient, amount=1, unit='oz')
                MenuItem.objects.create(menu=self.mine['menu'], recipe=recipe, order=n + 2)

        def count_queries():
            with CaptureQueriesContext(connection) as queries:
                self.client.get('/api/recipes/')
            return len(queries)

        add_recipes(0)
        few = count_queries()
        add_recipes(5)
        self.assertEqual(count_queries(), few)

    def test_guests_never_see_which_other_menus_a_drink_is_on(self):
        self.client.logout()
        response = self.client.get(f"/api/public/menu/{self.mine['menu'].share_token}/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        for item in response.data['items']:
            self.assertNotIn('menus', item['recipe'])

    def test_the_host_order_list_does_not_carry_menus_either(self):
        Order.objects.create(menu=self.mine['menu'], recipe=self.mine['recipe'], guest_name='Sam')
        response = self.client.get('/api/orders/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn('menus', response.data[0]['recipe'])


class CrossUserIsolationTests(TwoUserAPITestCase):
    """One user can never see or touch another user's rows.

    Another user's object is a 404, not a 403: the response must not confirm that the id
    exists at all.
    """

    def test_recipe_counts_ignore_another_users_recipes(self):
        # The API never lets this happen; forced here to prove the count doesn't rely on that.
        RecipeIngredient.objects.create(
            recipe=self.theirs['recipe'], ingredient=self.mine['ingredient'], amount=1, unit='oz',
        )
        response = self.client.get('/api/ingredients/')
        counts = {row['name']: row['recipe_count'] for row in response.data}
        self.assertEqual(counts['Plymouth Gin'], 1)

    def test_lists_contain_only_my_rows(self):
        for name, url in [
            ('category', '/api/categories/'),
            ('ingredient', '/api/ingredients/'),
            ('recipe', '/api/recipes/'),
            ('menu', '/api/menus/'),
            ('buy_list_item', '/api/buy-list/'),
        ]:
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertIn(self.mine[name].id, [row['id'] for row in response.data])
                model = type(self.mine[name])
                self.assertEqual(
                    {row['id'] for row in response.data},
                    set(model.objects.filter(owner=self.user).values_list('id', flat=True)),
                )

    def test_search_does_not_reach_another_users_rows(self):
        for url in ['/api/ingredients/?search=Smith', '/api/recipes/?search=Daiquiri',
                    '/api/categories/?search=Agave']:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).data, [])

    def test_my_own_rows_are_readable(self):
        for name, url in self.detail_urls(self.mine).items():
            with self.subTest(model=name):
                self.assertEqual(self.client.get(url).status_code, status.HTTP_200_OK)

    def test_another_users_rows_cannot_be_read(self):
        for name, url in self.detail_urls(self.theirs).items():
            with self.subTest(model=name):
                self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND)

    def test_another_users_rows_cannot_be_updated(self):
        for name, url in self.detail_urls(self.theirs).items():
            with self.subTest(model=name):
                response = self.client.patch(url, {'name': 'Hijacked', 'notes': 'Hijacked'}, format='json')
                self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.theirs['recipe'].refresh_from_db()
        self.theirs['buy_list_item'].refresh_from_db()
        self.assertEqual(self.theirs['recipe'].name, 'Daiquiri')
        self.assertEqual(self.theirs['buy_list_item'].notes, '')

    def test_another_users_rows_cannot_be_deleted(self):
        for name, url in self.detail_urls(self.theirs).items():
            with self.subTest(model=name):
                self.assertEqual(self.client.delete(url).status_code, status.HTTP_404_NOT_FOUND)
        for name in ['category', 'ingredient', 'recipe', 'menu', 'buy_list_item']:
            with self.subTest(model=name):
                self.theirs[name].refresh_from_db()  # raises DoesNotExist if it was deleted

    def test_another_users_detail_actions_are_not_found(self):
        menu = self.theirs['menu'].id
        calls = [
            ('get', f"/api/ingredients/{self.theirs['ingredient'].id}/recipes/", None),
            ('get', f"/api/categories/{self.theirs['category'].id}/ingredients/", None),
            ('get', f'/api/menus/{menu}/stats/', None),
            ('post', f'/api/menus/{menu}/activate/', None),
            ('post', f'/api/menus/{menu}/add-item/', {'recipe_id': self.mine['recipe'].id}),
            ('patch', f'/api/menus/{menu}/reorder-items/',
             [{'id': self.theirs['menu_item'].id, 'order': 9}]),
            ('delete', f"/api/menu-items/{self.theirs['menu_item'].id}/", None),
        ]
        for method, url, body in calls:
            with self.subTest(method=method, url=url):
                response = getattr(self.client, method)(url, body, format='json')
                self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.theirs['menu'].refresh_from_db()
        self.theirs['menu_item'].refresh_from_db()
        self.assertFalse(self.theirs['menu'].is_active)
        self.assertEqual(self.theirs['menu_item'].order, 1)
        self.assertEqual(self.theirs['menu'].items.count(), 1)

    def test_reordering_my_menu_cannot_move_another_menus_item(self):
        response = self.client.patch(
            f"/api/menus/{self.mine['menu'].id}/reorder-items/",
            [{'id': self.theirs['menu_item'].id, 'order': 9}],
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.theirs['menu_item'].refresh_from_db()
        self.assertEqual(self.theirs['menu_item'].order, 1)

    def test_recipe_filters_ignore_another_users_ids(self):
        # Put their ingredient in my recipe behind the API's back: even then, filtering by
        # an ingredient or category that is not mine must match nothing.
        RecipeIngredient.objects.create(
            recipe=self.mine['recipe'], ingredient=self.theirs['ingredient'], amount=1, unit='oz',
        )
        for query in [f"ingredient={self.theirs['ingredient'].id}",
                      f"category={self.theirs['category'].id}"]:
            with self.subTest(query=query):
                self.assertEqual(self.client.get(f'/api/recipes/?{query}').data, [])

    def test_stats_do_not_name_another_users_recipe(self):
        # The API no longer lets an order name a drink that is off its menu; a row that
        # predates that check still must not leak the other user's recipe.
        Order.objects.create(menu=self.mine['menu'], recipe=self.theirs['recipe'], guest_name='Sam')
        response = self.client.get(f"/api/menus/{self.mine['menu'].id}/stats/")
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn('Daiquiri', str(response.data))

    def test_activating_my_menu_leaves_another_users_active_menu_alone(self):
        self.theirs['menu'].is_active = True
        self.theirs['menu'].save()
        mine_old = Menu.objects.create(owner=self.user, name='Last Week', is_active=True)

        response = self.client.post(f"/api/menus/{self.mine['menu'].id}/activate/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.theirs['menu'].refresh_from_db()
        mine_old.refresh_from_db()
        self.assertTrue(self.theirs['menu'].is_active)
        self.assertFalse(mine_old.is_active)


class ForeignIdTests(TwoUserAPITestCase):
    """Ids in a request body must name the requester's own rows.

    Scoping the queryset does not cover these; each is rejected exactly as a nonexistent id
    would be.
    """

    def test_ingredient_cannot_join_another_users_category(self):
        response = self.client.post(
            '/api/ingredients/',
            {'name': 'Tanqueray', 'category_id': self.theirs['category'].id},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('category_id', response.data)

    def test_ingredient_cannot_be_moved_into_another_users_category(self):
        response = self.client.patch(
            f"/api/ingredients/{self.mine['ingredient'].id}/",
            {'category_id': self.theirs['category'].id},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.mine['ingredient'].refresh_from_db()
        self.assertEqual(self.mine['ingredient'].category, self.mine['category'])

    def recipe_payload(self, ingredient):
        return {
            'name': 'Borrowed',
            'ingredients': [{'ingredient_id': ingredient.id, 'amount': 2, 'unit': 'oz'}],
        }

    def test_recipe_cannot_be_created_with_another_users_ingredient(self):
        response = self.client.post(
            '/api/recipes/', self.recipe_payload(self.theirs['ingredient']), format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(Recipe.objects.filter(name='Borrowed').exists())

    def test_recipe_cannot_be_updated_to_use_another_users_ingredient(self):
        response = self.client.put(
            f"/api/recipes/{self.mine['recipe'].id}/",
            self.recipe_payload(self.theirs['ingredient']),
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(
            list(self.mine['recipe'].ingredients.all()), [self.mine['ingredient']],
        )

    def test_another_users_recipe_cannot_be_added_to_my_menu(self):
        response = self.client.post(
            f"/api/menus/{self.mine['menu'].id}/add-item/",
            {'recipe_id': self.theirs['recipe'].id},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('recipe_id', response.data)
        self.assertEqual(self.mine['menu'].items.count(), 1)

    def test_another_users_ingredient_cannot_go_on_my_buy_list(self):
        other_ingredient = Ingredient.objects.create(owner=self.other, name='Wray & Nephew')
        response = self.client.post(
            '/api/buy-list/', {'ingredient_id': other_ingredient.id}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertFalse(BuyListItem.objects.filter(ingredient=other_ingredient).exists())

    def test_buy_list_does_not_hand_back_another_users_existing_item(self):
        """Posting an ingredient already on a list returns that item -- but only my own."""
        response = self.client.post(
            '/api/buy-list/', {'ingredient_id': self.theirs['ingredient'].id}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)


class PerOwnerNameTests(TwoUserAPITestCase):
    """Category and ingredient names are unique within an account, not across accounts."""

    def test_i_can_use_a_name_another_user_already_has(self):
        for url, name in [('/api/categories/', 'Agave'), ('/api/ingredients/', 'Smith & Cross')]:
            with self.subTest(url=url):
                response = self.client.post(url, {'name': name}, format='json')
                self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_new_category_gets_its_own_generic_ingredient_not_another_users(self):
        response = self.client.post('/api/categories/', {'name': 'Agave'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        generic = Ingredient.objects.get(owner=self.user, name='Agave')
        self.assertTrue(generic.is_generic)
        self.assertEqual(generic.category.owner, self.user)
        self.assertFalse(Ingredient.objects.filter(owner=self.other, name='Agave').exists())

    def test_i_cannot_use_one_of_my_own_names_twice(self):
        for url, name in [('/api/categories/', 'Gin'), ('/api/ingredients/', 'Plymouth Gin')]:
            with self.subTest(url=url):
                response = self.client.post(url, {'name': name}, format='json')
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
                self.assertIn('already exists', str(response.data['name']))

    def test_renaming_onto_one_of_my_own_names_is_rejected(self):
        response = self.client.patch(
            f"/api/ingredients/{self.mine['ingredient'].id}/", {'name': 'Rum'}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    def test_saving_a_row_under_its_existing_name_is_fine(self):
        for name, body in [('category', {'name': 'Gin', 'notes': 'juniper'}),
                           ('ingredient', {'name': 'Plymouth Gin', 'stock_level': 50})]:
            with self.subTest(model=name):
                response = self.client.patch(self.detail_urls(self.mine)[name], body, format='json')
                self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_the_database_enforces_it_too(self):
        with self.assertRaises(IntegrityError), transaction.atomic():
            Ingredient.objects.create(owner=self.user, name='Plymouth Gin')
        with self.assertRaises(IntegrityError), transaction.atomic():
            IngredientCategory.objects.create(owner=self.user, name='Gin')

    def test_a_row_cannot_exist_without_an_owner(self):
        for model in [IngredientCategory, Ingredient, Recipe, Menu]:
            with self.subTest(model=model.__name__):
                with self.assertRaises(IntegrityError), transaction.atomic():
                    model.objects.create(name='Nobody')
        with self.assertRaises(IntegrityError), transaction.atomic():
            BuyListItem.objects.create(ingredient=Ingredient.objects.create(owner=self.user, name='Tonic'))


class OwnerAssignmentTests(TwoUserAPITestCase):
    """Everything created through the API belongs to whoever created it, and only them."""

    def test_created_rows_belong_to_the_requester(self):
        ingredient = self.client.post('/api/ingredients/', {'name': 'Campari'}, format='json')
        recipe = self.client.post(
            '/api/recipes/',
            {'name': 'Negroni', 'ingredients': [
                {'ingredient_id': self.mine['ingredient'].id, 'amount': 1, 'unit': 'oz'},
            ]},
            format='json',
        )
        menu = self.client.post('/api/menus/', {'name': 'Sunday'}, format='json')
        buy = self.client.post('/api/buy-list/', {'ingredient_id': ingredient.data['id']}, format='json')
        for response, model in [(ingredient, Ingredient), (recipe, Recipe), (menu, Menu),
                                (buy, BuyListItem)]:
            with self.subTest(model=model.__name__):
                self.assertEqual(response.status_code, status.HTTP_201_CREATED)
                self.assertEqual(model.objects.get(pk=response.data['id']).owner, self.user)

    def test_category_and_its_generic_ingredient_belong_to_the_requester(self):
        response = self.client.post('/api/categories/', {'name': 'Vermouth'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(IngredientCategory.objects.get(name='Vermouth').owner, self.user)
        generic = Ingredient.objects.get(name='Vermouth')
        self.assertEqual(generic.owner, self.user)
        self.assertTrue(generic.is_generic)

    def test_owner_in_the_request_body_is_ignored(self):
        calls = [
            ('/api/ingredients/', {'name': 'Campari'}, Ingredient),
            ('/api/categories/', {'name': 'Amaro'}, IngredientCategory),
            ('/api/recipes/', {'name': 'Negroni', 'ingredients': []}, Recipe),
            ('/api/menus/', {'name': 'Sunday'}, Menu),
        ]
        for url, body, model in calls:
            with self.subTest(url=url):
                body = {**body, 'owner': self.other.id, 'owner_id': self.other.id}
                response = self.client.post(url, body, format='json')
                self.assertEqual(response.status_code, status.HTTP_201_CREATED)
                self.assertNotIn('owner', response.data)
                self.assertEqual(model.objects.get(pk=response.data['id']).owner, self.user)

    def test_owner_cannot_be_reassigned_by_update(self):
        response = self.client.patch(
            f"/api/recipes/{self.mine['recipe'].id}/",
            {'owner': self.other.id, 'owner_id': self.other.id},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.mine['recipe'].refresh_from_db()
        self.assertEqual(self.mine['recipe'].owner, self.user)

    def test_renaming_a_category_renames_only_my_generic_ingredient(self):
        generic = Ingredient.objects.create(
            owner=self.user, name='Gin', category=self.mine['category'], is_generic=True,
        )
        response = self.client.patch(
            f"/api/categories/{self.mine['category'].id}/", {'name': 'Genever'}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        generic.refresh_from_db()
        self.assertEqual(generic.name, 'Genever')


class MenuAPITests(AuthenticatedAPITestCase):
    """Menus and their items."""

    def setUp(self):
        super().setUp()
        self.negroni = Recipe.objects.create(owner=self.user, name='Negroni')
        self.martini = Recipe.objects.create(owner=self.user, name='Martini')
        self.menu = Menu.objects.create(owner=self.user, name='Friday Night')

    def test_create_menu(self):
        response = self.client.post(
            '/api/menus/', {'name': 'Sunday', 'top_decoration': 'maple'}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['top_decoration'], 'maple')
        self.assertFalse(response.data['is_active'])
        self.assertEqual(response.data['items'], [])

    def test_is_active_cannot_be_set_directly(self):
        response = self.client.patch(
            f'/api/menus/{self.menu.id}/', {'is_active': True}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.menu.refresh_from_db()
        self.assertFalse(self.menu.is_active)

    def test_notes_are_saved_and_shown_on_the_public_menu(self):
        notes = '# Neat Pours\n- Hibiki Harmony\n- Choya Umeshu'
        response = self.client.patch(
            f'/api/menus/{self.menu.id}/', {'notes': notes}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['notes'], notes)
        self.client.logout()
        response = self.client.get(f'/api/public/menu/{self.menu.share_token}/')
        self.assertEqual(response.data['notes'], notes)

    def test_list_reports_item_count(self):
        MenuItem.objects.create(menu=self.menu, recipe=self.negroni, order=1)
        response = self.client.get('/api/menus/')
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]['item_count'], 1)
        self.assertNotIn('items', response.data[0])

    def test_activate_publishes_and_deactivates_my_other_menus(self):
        old = Menu.objects.create(owner=self.user, name='Last Week', is_active=True)
        response = self.client.post(f'/api/menus/{self.menu.id}/activate/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data['is_active'])
        self.assertTrue(response.data['is_published'])
        old.refresh_from_db()
        self.assertFalse(old.is_active)

    def test_add_item_appends_in_order(self):
        for recipe in [self.negroni, self.martini]:
            response = self.client.post(
                f'/api/menus/{self.menu.id}/add-item/', {'recipe_id': recipe.id}, format='json',
            )
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        items = response.data['items']
        self.assertEqual([item['recipe']['name'] for item in items], ['Negroni', 'Martini'])
        self.assertEqual([item['order'] for item in items], [1, 2])

    def test_add_item_twice_is_rejected(self):
        MenuItem.objects.create(menu=self.menu, recipe=self.negroni, order=1)
        response = self.client.post(
            f'/api/menus/{self.menu.id}/add-item/', {'recipe_id': self.negroni.id}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(response.data['detail'], 'This recipe is already on the menu.')

    def test_reorder_items(self):
        first = MenuItem.objects.create(menu=self.menu, recipe=self.negroni, order=1)
        second = MenuItem.objects.create(menu=self.menu, recipe=self.martini, order=2)
        response = self.client.patch(
            f'/api/menus/{self.menu.id}/reorder-items/',
            [{'id': first.id, 'order': 2}, {'id': second.id, 'order': 1}],
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            list(self.menu.items.values_list('recipe__name', flat=True)), ['Martini', 'Negroni'],
        )

    def test_remove_item(self):
        item = MenuItem.objects.create(menu=self.menu, recipe=self.negroni, order=1)
        response = self.client.delete(f'/api/menu-items/{item.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(self.menu.items.count(), 0)

    def test_deleting_a_menu_takes_its_items_and_orders_with_it(self):
        MenuItem.objects.create(menu=self.menu, recipe=self.negroni, order=1)
        Order.objects.create(menu=self.menu, recipe=self.negroni, guest_name='Sam')
        response = self.client.delete(f'/api/menus/{self.menu.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertEqual(MenuItem.objects.count(), 0)
        self.assertEqual(Order.objects.count(), 0)
        self.assertTrue(Recipe.objects.filter(pk=self.negroni.pk).exists())


class OrderAPITests(AuthenticatedAPITestCase):
    """The bartender's side: the signed-in owner lists, fulfils and cancels their orders."""

    def setUp(self):
        super().setUp()
        self.recipe = Recipe.objects.create(owner=self.user, name='Negroni')
        self.menu = Menu.objects.create(owner=self.user, name='Friday Night', is_active=True)
        MenuItem.objects.create(menu=self.menu, recipe=self.recipe, order=1)

    def place(self, guest='Sam'):
        return Order.objects.create(menu=self.menu, recipe=self.recipe, guest_name=guest)

    def test_orders_are_listed_oldest_first(self):
        first, second = self.place('Sam'), self.place('Alex')
        response = self.client.get('/api/orders/')
        self.assertEqual([order['id'] for order in response.data], [first.id, second.id])

    def test_filter_by_fulfilled(self):
        waiting = self.place('Sam')
        done = self.place('Alex')
        done.is_fulfilled = True
        done.save()
        response = self.client.get('/api/orders/?fulfilled=false')
        self.assertEqual([order['id'] for order in response.data], [waiting.id])
        response = self.client.get('/api/orders/?today=true&fulfilled=true')
        self.assertEqual([order['id'] for order in response.data], [done.id])

    def test_listing_takes_the_same_queries_however_many_drinks_wait(self):
        """The app asks for this list every few seconds, so it must not query per ingredient."""
        def count():
            with CaptureQueriesContext(connection) as queries:
                self.client.get('/api/orders/')
            return len(queries)

        def order_a_drink(name):
            category = IngredientCategory.objects.create(owner=self.user, name=name)
            ingredient = Ingredient.objects.create(owner=self.user, name=f'{name} bottle', category=category)
            recipe = Recipe.objects.create(owner=self.user, name=f'{name} drink')
            RecipeIngredient.objects.create(recipe=recipe, ingredient=ingredient, amount=1, unit='oz')
            Order.objects.create(menu=self.menu, recipe=recipe, guest_name='Sam')

        order_a_drink('Rum')
        before = count()
        order_a_drink('Gin')
        order_a_drink('Rye')
        self.assertEqual(count(), before)

    def test_today_is_the_last_twelve_hours_whatever_the_date(self):
        """The UTC date turns over mid-evening in the US; waiting orders must survive it."""
        waiting, old = self.place('Sam'), self.place('Alex')
        midnight = timezone.now().replace(hour=0, minute=5, second=0, microsecond=0)
        Order.objects.filter(pk=waiting.pk).update(created_at=midnight - timedelta(minutes=15))
        Order.objects.filter(pk=old.pk).update(created_at=midnight - timedelta(hours=13))
        with mock.patch('cocktails.views.timezone.now', return_value=midnight):
            response = self.client.get('/api/orders/?today=true&fulfilled=false')
        self.assertEqual([order['id'] for order in response.data], [waiting.id])

    def test_fulfil_an_order(self):
        order = self.place()
        response = self.client.patch(
            f'/api/orders/{order.id}/', {'is_fulfilled': True}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        order.refresh_from_db()
        self.assertTrue(order.is_fulfilled)

    def test_cancel_an_order(self):
        order = self.place()
        response = self.client.delete(f'/api/orders/{order.id}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Order.objects.exists())

    def test_orders_cannot_be_created_here(self):
        """An order only ever starts from a shared menu, through the share-token URL."""
        response = self.client.post(
            '/api/orders/',
            {'recipe_id': self.recipe.id, 'menu_id': self.menu.id, 'guest_name': 'Sam'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_put_is_not_allowed(self):
        order = self.place()
        response = self.client.put(f'/api/orders/{order.id}/', {'guest_name': 'X'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)


class OrderOwnershipTests(TwoUserAPITestCase):
    """Orders belong to whoever owns their menu, and nobody else can see or touch them."""

    def setUp(self):
        super().setUp()
        self.my_order = Order.objects.create(
            menu=self.mine['menu'], recipe=self.mine['recipe'], guest_name='Sam',
        )
        self.their_order = Order.objects.create(
            menu=self.theirs['menu'], recipe=self.theirs['recipe'], guest_name='Alex',
        )

    def test_list_holds_only_my_orders(self):
        response = self.client.get('/api/orders/')
        self.assertEqual([order['id'] for order in response.data], [self.my_order.id])

    def test_another_users_order_is_a_404(self):
        url = f'/api/orders/{self.their_order.id}/'
        self.assertEqual(self.client.get(url).status_code, status.HTTP_404_NOT_FOUND)
        response = self.client.patch(url, {'is_fulfilled': True}, format='json')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_404_NOT_FOUND)
        self.their_order.refresh_from_db()
        self.assertFalse(self.their_order.is_fulfilled)

    def test_patch_cannot_move_an_order_or_swap_its_recipe(self):
        """Ids in the body are ignored, so they cannot reach into another user's bar."""
        response = self.client.patch(
            f'/api/orders/{self.my_order.id}/',
            {
                'menu_id': self.theirs['menu'].id,
                'recipe_id': self.theirs['recipe'].id,
                'guest_name': 'Mallory',
            },
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['recipe']['name'], 'Martini')
        self.my_order.refresh_from_db()
        self.assertEqual(self.my_order.menu, self.mine['menu'])
        self.assertEqual(self.my_order.recipe, self.mine['recipe'])
        self.assertEqual(self.my_order.guest_name, 'Sam')


class GuestOrderAPITests(APITestCase):
    """Guest ordering through the share-token URLs: no session, scoped to one menu.

    Deliberately anonymous. The share token is the only credential a guest has, and their
    name is the only thing separating their orders from another guest's.
    """

    def setUp(self):
        owner = get_user_model().objects.create_user(username='tester', email='tester@example.com')
        self.recipe = Recipe.objects.create(owner=owner, name='Negroni')
        self.off_menu_recipe = Recipe.objects.create(owner=owner, name='Zombie')
        self.menu = Menu.objects.create(owner=owner, name='Friday Night', is_active=True)
        MenuItem.objects.create(menu=self.menu, recipe=self.recipe, order=1)
        # Saved after the active menu, with is_active False, so it does not deactivate it.
        self.draft_menu = Menu.objects.create(owner=owner, name='Next Month', is_published=True)
        MenuItem.objects.create(menu=self.draft_menu, recipe=self.recipe, order=1)
        self.url = f'/api/public/menu/{self.menu.share_token}/orders/'
        self.draft_url = f'/api/public/menu/{self.draft_menu.share_token}/orders/'

    def place(self, guest='Sam', menu=None):
        return Order.objects.create(menu=menu or self.menu, recipe=self.recipe, guest_name=guest)

    def order(self, url=None, **overrides):
        body = {'recipe_id': self.recipe.id, 'guest_name': 'Sam', **overrides}
        return self.client.post(url or self.url, body, format='json')

    # --- placing ---

    def test_guest_can_place_an_order(self):
        response = self.order()
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['recipe']['name'], 'Negroni')
        self.assertEqual(response.data['menu_id'], self.menu.id)
        self.assertFalse(response.data['is_fulfilled'])

    def test_order_needs_a_guest_name(self):
        response = self.client.post(self.url, {'recipe_id': self.recipe.id}, format='json')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('guest_name', response.data)

    def test_unknown_share_token_is_a_404(self):
        response = self.order(url='/api/public/menu/00000000-0000-0000-0000-000000000000/orders/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertFalse(Order.objects.exists())

    def test_inactive_menu_does_not_take_orders(self):
        """Published is not enough: a menu can be previewed by its link before the party."""
        response = self.order(url=self.draft_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertFalse(Order.objects.exists())

    def test_drink_must_be_on_the_menu(self):
        response = self.order(recipe_id=self.off_menu_recipe.id)
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('recipe_id', response.data)
        self.assertFalse(Order.objects.exists())

    def test_body_cannot_redirect_the_order_or_mark_it_served(self):
        response = self.order(menu_id=self.draft_menu.id, is_fulfilled=True)
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        order = Order.objects.get()
        self.assertEqual(order.menu, self.menu)
        self.assertFalse(order.is_fulfilled)

    # --- the pending-order limit ---

    def test_guest_cannot_have_more_than_two_drinks_on_the_way(self):
        self.place('Sam')
        self.place('Sam')
        response = self.order()
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn('2 drinks on the way', response.data['detail'])
        self.assertEqual(Order.objects.count(), 2)

    def test_a_served_drink_frees_a_slot(self):
        self.place('Sam')
        served = self.place('Sam')
        served.is_fulfilled = True
        served.save()
        self.assertEqual(self.order().status_code, status.HTTP_201_CREATED)

    def test_a_cancelled_drink_frees_a_slot(self):
        self.place('Sam')
        cancelled = self.place('Sam')
        self.client.delete(f'{self.url}{cancelled.id}/?guest_name=Sam')
        self.assertEqual(self.order().status_code, status.HTTP_201_CREATED)

    def test_limit_is_per_guest(self):
        self.place('Sam')
        self.place('Sam')
        self.assertEqual(self.order(guest_name='Alex').status_code, status.HTTP_201_CREATED)

    def test_limit_is_per_menu(self):
        self.place('Sam', menu=self.draft_menu)
        self.place('Sam', menu=self.draft_menu)
        self.assertEqual(self.order().status_code, status.HTTP_201_CREATED)

    # --- listing ---

    def test_guest_sees_only_their_own_orders_on_this_menu(self):
        mine = self.place('Sam')
        self.place('Alex')
        self.place('Sam', menu=self.draft_menu)
        response = self.client.get(self.url, {'guest_name': 'Sam'})
        self.assertEqual([order['id'] for order in response.data], [mine.id])

    def test_listing_without_a_name_returns_nothing(self):
        """The share token alone must not hand over the whole party's order list."""
        self.place('Sam')
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, [])

    def test_orders_can_still_be_read_once_the_menu_is_inactive(self):
        order = self.place('Sam', menu=self.draft_menu)
        response = self.client.get(self.draft_url, {'guest_name': 'Sam'})
        self.assertEqual([o['id'] for o in response.data], [order.id])

    def test_guest_order_list_is_not_publicly_cacheable(self):
        """Per-guest data on an anonymous URL: a CDN must never hold on to it."""
        self.place('Sam')
        response = self.client.get(self.url, {'guest_name': 'Sam'})
        self.assertNotIn('Cache-Control', response)

    # --- cancelling ---

    def test_guest_can_cancel_their_own_order(self):
        order = self.place('Sam')
        response = self.client.delete(f'{self.url}{order.id}/?guest_name=Sam')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Order.objects.exists())

    def test_cancel_needs_the_matching_name(self):
        order = self.place('Sam')
        for query in ('', '?guest_name=Alex'):
            with self.subTest(query=query):
                response = self.client.delete(f'{self.url}{order.id}/{query}')
                self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(Order.objects.exists())

    def test_cancel_needs_the_orders_own_menu_token(self):
        order = self.place('Sam')
        response = self.client.delete(f'{self.draft_url}{order.id}/?guest_name=Sam')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertTrue(Order.objects.exists())

    def test_served_order_cannot_be_cancelled(self):
        order = self.place('Sam')
        order.is_fulfilled = True
        order.save()
        response = self.client.delete(f'{self.url}{order.id}/?guest_name=Sam')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertTrue(Order.objects.exists())

    def test_guest_cannot_fulfil_an_order(self):
        order = self.place('Sam')
        response = self.client.patch(
            f'{self.url}{order.id}/?guest_name=Sam', {'is_fulfilled': True}, format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)


class BuyListAPITests(AuthenticatedAPITestCase):
    """The buy list: one entry per ingredient."""

    def setUp(self):
        super().setUp()
        self.category = IngredientCategory.objects.create(owner=self.user, name='Gin')
        self.ingredient = Ingredient.objects.create(
            owner=self.user, name='Plymouth Gin', category=self.category,
        )

    def add(self, **extra):
        return self.client.post(
            '/api/buy-list/', {'ingredient_id': self.ingredient.id, **extra}, format='json',
        )

    def test_add_ingredient(self):
        response = self.add(notes='two bottles')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data['ingredient']['name'], 'Plymouth Gin')
        self.assertEqual(response.data['ingredient']['category']['name'], 'Gin')
        self.assertEqual(response.data['notes'], 'two bottles')

    def test_adding_twice_returns_the_existing_entry(self):
        first = self.add(notes='two bottles')
        second = self.add(notes='ignored')
        self.assertEqual(second.status_code, status.HTTP_200_OK)
        self.assertEqual(second.data['id'], first.data['id'])
        self.assertEqual(second.data['notes'], 'two bottles')
        self.assertEqual(BuyListItem.objects.count(), 1)

    def test_list_is_newest_first(self):
        tonic = Ingredient.objects.create(owner=self.user, name='Tonic')
        self.add()
        self.client.post('/api/buy-list/', {'ingredient_id': tonic.id}, format='json')
        response = self.client.get('/api/buy-list/')
        self.assertEqual(
            [row['ingredient']['name'] for row in response.data], ['Tonic', 'Plymouth Gin'],
        )

    def test_update_notes(self):
        item = self.add().data['id']
        response = self.client.patch(f'/api/buy-list/{item}/', {'notes': 'the navy strength'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['notes'], 'the navy strength')

    def test_remove(self):
        item = self.add().data['id']
        response = self.client.delete(f'/api/buy-list/{item}/')
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(BuyListItem.objects.exists())
        self.assertTrue(Ingredient.objects.filter(pk=self.ingredient.pk).exists())

    def test_put_is_not_allowed(self):
        item = self.add().data['id']
        response = self.client.put(f'/api/buy-list/{item}/', {'notes': 'x'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    def test_deleting_the_ingredient_removes_it_from_the_list(self):
        self.add()
        self.client.delete(f'/api/ingredients/{self.ingredient.id}/')
        self.assertFalse(BuyListItem.objects.exists())


class OwnerAdminTests(TestCase):
    """Django admin shows who owns each row and will not create a row nobody owns."""

    def setUp(self):
        User = get_user_model()
        self.admin_user = User.objects.create_superuser(username='admin', email='admin@example.com')
        self.owner = User.objects.create_user(username='tester', email='tester@example.com')
        self.client.force_login(self.admin_user)
        category = IngredientCategory.objects.create(owner=self.owner, name='Gin')
        ingredient = Ingredient.objects.create(owner=self.owner, name='Plymouth Gin', category=category)
        Recipe.objects.create(owner=self.owner, name='Martini')
        Menu.objects.create(owner=self.owner, name='Friday Night')
        BuyListItem.objects.create(owner=self.owner, ingredient=ingredient)

    def test_changelists_show_and_filter_by_owner(self):
        for model in ['ingredientcategory', 'ingredient', 'recipe', 'menu', 'buylistitem']:
            with self.subTest(model=model):
                response = self.client.get(f'/admin/cocktails/{model}/')
                self.assertEqual(response.status_code, 200)
                self.assertContains(response, 'column-owner')
                self.assertContains(response, f'?owner__id__exact={self.owner.id}')
                filtered = self.client.get(
                    f'/admin/cocktails/{model}/?owner__id__exact={self.admin_user.id}'
                )
                self.assertEqual(filtered.context['cl'].result_count, 0)

    def test_add_forms_load(self):
        for model in ['ingredientcategory', 'ingredient', 'recipe', 'menu', 'buylistitem']:
            with self.subTest(model=model):
                response = self.client.get(f'/admin/cocktails/{model}/add/')
                self.assertEqual(response.status_code, 200)
                self.assertContains(response, 'name="owner"')

    def test_a_row_cannot_be_created_without_an_owner(self):
        response = self.client.post('/admin/cocktails/ingredient/add/', {'name': 'Tonic'})
        self.assertEqual(response.status_code, 200)
        self.assertIn('owner', response.context['adminform'].form.errors)
        self.assertFalse(Ingredient.objects.filter(name='Tonic').exists())

    def test_category_created_in_admin_gives_its_generic_ingredient_the_same_owner(self):
        response = self.client.post('/admin/cocktails/ingredientcategory/add/', {
            'owner': self.owner.id, 'name': 'Rum', 'notes': '', 'create_generic_ingredient': 'on',
        })
        self.assertEqual(response.status_code, 302)
        generic = Ingredient.objects.get(name='Rum')
        self.assertEqual(generic.owner, self.owner)
        self.assertTrue(generic.is_generic)

    def test_recipe_source_typed_without_a_scheme_is_saved_as_https(self):
        response = self.client.post('/admin/cocktails/recipe/add/', {
            'owner': self.owner.id, 'name': 'Gimlet', 'notes': '', 'garnish': '',
            'source_url': 'punchdrink.com/recipes/gimlet',
            'recipe_ingredients-TOTAL_FORMS': '0', 'recipe_ingredients-INITIAL_FORMS': '0',
        })
        self.assertEqual(response.status_code, 302)
        self.assertEqual(
            Recipe.objects.get(name='Gimlet').source_url, 'https://punchdrink.com/recipes/gimlet',
        )


class AnonymousAccessTests(APITestCase):
    """What an unauthenticated caller can and cannot do.

    Nothing, except the two things guests need: reading a menu by its share token and
    ordering from it. Deliberately NOT inheriting AuthenticatedAPITestCase -- these tests
    are about the anonymous client.
    """

    def setUp(self):
        super().setUp()
        owner = get_user_model().objects.create_user(username='tester', email='tester@example.com')
        self.category = IngredientCategory.objects.create(owner=owner, name='Gin')
        self.ingredient = Ingredient.objects.create(
            owner=owner, name='Plymouth Gin', category=self.category,
        )
        self.recipe = Recipe.objects.create(owner=owner, name='Martini')
        RecipeIngredient.objects.create(
            recipe=self.recipe, ingredient=self.ingredient, amount=2.5, unit='oz'
        )
        self.menu = Menu.objects.create(owner=owner, name='Friday Night', is_published=True)
        self.menu_item = MenuItem.objects.create(menu=self.menu, recipe=self.recipe, order=1)

    # --- reads are refused ---
    # 401, not 403: accounts.authentication.SessionAuthentication offers a WWW-Authenticate
    # value so that "not signed in" is distinguishable from "not allowed". The frontend
    # sends a 401 to the login page.

    def test_anonymous_cannot_read_anything_private(self):
        """Truncating a share URL must not hand a guest the owner's whole bar."""
        urls = [
            '/api/ingredients/',
            f'/api/ingredients/{self.ingredient.id}/',
            '/api/recipes/',
            f'/api/recipes/{self.recipe.id}/',
            '/api/categories/',
            f'/api/categories/{self.category.id}/',
            '/api/menus/',
            f'/api/menus/{self.menu.id}/',
            f'/api/menus/{self.menu.id}/stats/',
            '/api/buy-list/',
            '/api/starter-bar/',
            '/api/hello/',
        ]
        for url in urls:
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_menu_list_does_not_leak_share_tokens(self):
        """A share token is the only credential a guest has; the menu list hands out all of them."""
        response = self.client.get('/api/menus/')
        self.assertNotIn(str(self.menu.share_token), response.content.decode())

    def test_signed_in_user_can_read(self):
        """The other half of the flip: a session is enough, with no login UI yet."""
        self.client.force_login(
            get_user_model().objects.create_user(username='owner', email='owner@example.com')
        )
        for url in ['/api/ingredients/', '/api/recipes/', '/api/menus/', '/api/buy-list/']:
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, status.HTTP_200_OK)

    # --- writes are refused ---

    def test_anonymous_cannot_create_ingredient(self):
        """The destructive hole this whole change exists to close."""
        response = self.client.post('/api/ingredients/', {'name': 'Rye'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertFalse(Ingredient.objects.filter(name='Rye').exists())

    def test_anonymous_cannot_update_ingredient(self):
        response = self.client.patch(
            f'/api/ingredients/{self.ingredient.id}/', {'name': 'Vandalised'}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.ingredient.refresh_from_db()
        self.assertEqual(self.ingredient.name, 'Plymouth Gin')

    def test_anonymous_cannot_delete_recipe(self):
        """`curl -X DELETE .../api/recipes/12/` was the exact exposure."""
        response = self.client.delete(f'/api/recipes/{self.recipe.id}/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertTrue(Recipe.objects.filter(pk=self.recipe.pk).exists())

    def test_anonymous_cannot_create_category(self):
        response = self.client.post('/api/categories/', {'name': 'Mezcal'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_anonymous_cannot_create_menu(self):
        response = self.client.post('/api/menus/', {'name': 'Hijacked'}, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_anonymous_cannot_activate_menu(self):
        """Activation is a POST action, so it falls under the same default."""
        response = self.client.post(f'/api/menus/{self.menu.id}/activate/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.menu.refresh_from_db()
        self.assertFalse(self.menu.is_active)

    def test_anonymous_cannot_remove_menu_item(self):
        response = self.client.delete(f'/api/menu-items/{self.menu_item.id}/')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertTrue(MenuItem.objects.filter(pk=self.menu_item.pk).exists())

    def test_anonymous_cannot_add_to_buy_list(self):
        response = self.client.post(
            '/api/buy-list/', {'ingredient_id': self.ingredient.id}, format='json'
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertFalse(BuyListItem.objects.exists())

    # --- the two deliberate exemptions must keep working ---

    def test_public_menu_is_readable_by_share_token(self):
        """Guests open a shared menu with no account; breaking this breaks every QR code."""
        response = self.client.get(f'/api/public/menu/{self.menu.share_token}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data['name'], 'Friday Night')

    def test_guests_are_not_sent_what_only_the_host_should_see(self):
        self.menu.theme_notes = 'Ask Jo about candles'
        self.menu.is_active = True
        self.menu.save()
        RecipeIngredient.objects.get_or_create(
            recipe=self.recipe, ingredient=self.ingredient, defaults={'amount': 1, 'unit': 'oz'},
        )
        MenuItem.objects.get_or_create(menu=self.menu, recipe=self.recipe)
        shared = f'/api/public/menu/{self.menu.share_token}/'
        menu = self.client.get(shared).data
        order = self.client.post(
            f'{shared}orders/', {'recipe_id': self.recipe.id, 'guest_name': 'Sam'}, format='json',
        ).data
        self.assertNotIn('theme_notes', menu)
        for recipe in [menu['items'][0]['recipe'], order['recipe']]:
            self.assertNotIn('source_url', recipe)
            ingredient = recipe['ingredients'][0]['ingredient']
            # What the page shows, and what the drink's color and glass are worked out from
            self.assertEqual(set(ingredient), {'id', 'name', 'category', 'color'})
            if ingredient['category']:
                self.assertEqual(set(ingredient['category']), {'id', 'name'})

    def test_guest_can_still_place_an_order(self):
        """Guests order without accounts, through the share-token URL of the active menu."""
        self.menu.is_active = True
        self.menu.save()
        response = self.client.post(
            f'/api/public/menu/{self.menu.share_token}/orders/',
            {'recipe_id': self.recipe.id, 'guest_name': 'Sam'},
            format='json',
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Order.objects.filter(guest_name='Sam').exists())

    def test_anonymous_cannot_use_the_bartenders_order_endpoint(self):
        """Listing, fulfilling and cancelling by bare order id all need the owner's session."""
        order = Order.objects.create(menu=self.menu, recipe=self.recipe, guest_name='Alex')
        url = f'/api/orders/{order.id}/'
        self.assertEqual(self.client.get('/api/orders/').status_code, status.HTTP_401_UNAUTHORIZED)
        response = self.client.patch(url, {'is_fulfilled': True}, format='json')
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.delete(url).status_code, status.HTTP_401_UNAUTHORIZED)
        order.refresh_from_db()
        self.assertFalse(order.is_fulfilled)


class CacheHeaderTests(APITestCase):
    """`Cache-Control: public` must appear only on anonymous, share-token-keyed responses.

    Task 5.0 puts Vercel's CDN in front of the API. A per-user response marked public would
    then be cached and served to whoever asks next -- one user seeing another's data.
    """

    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username='tester',
            email='tester@example.com',
        )
        self.category = IngredientCategory.objects.create(owner=self.user, name='Gin')
        self.ingredient = Ingredient.objects.create(owner=self.user, name='London Dry', category=self.category)
        self.recipe = Recipe.objects.create(owner=self.user, name='Martini')
        self.menu = Menu.objects.create(owner=self.user, name='Friday Night')

    def private_read_urls(self):
        return [
            '/api/ingredients/',
            f'/api/ingredients/{self.ingredient.id}/',
            '/api/recipes/',
            f'/api/recipes/{self.recipe.id}/',
            '/api/categories/',
            f'/api/categories/{self.category.id}/',
            '/api/menus/',
            f'/api/menus/{self.menu.id}/',
            '/api/buy-list/',
            '/api/orders/',
        ]

    def test_public_menu_is_briefly_publicly_cacheable(self):
        response = self.client.get(f'/api/public/menu/{self.menu.share_token}/')
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        directives = {d.strip() for d in response['Cache-Control'].split(',')}
        self.assertIn('public', directives)
        self.assertIn('max-age=30', directives)
        # A menu fix should reach guests in seconds, not after minutes of stale copies.
        self.assertNotIn('stale-while-revalidate', response['Cache-Control'])

    def test_missing_public_menu_is_not_cached(self):
        response = self.client.get('/api/public/menu/00000000-0000-0000-0000-000000000000/')
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertNotIn('public', response.get('Cache-Control', ''))

    def test_no_other_read_is_publicly_cacheable(self):
        self.client.force_login(self.user)
        for url in self.private_read_urls():
            with self.subTest(url=url):
                response = self.client.get(url)
                self.assertEqual(response.status_code, status.HTTP_200_OK)
                self.assertNotIn('public', response.get('Cache-Control', ''))

    def test_authenticated_responses_vary_on_cookie(self):
        """SessionMiddleware adds this once the session is read; verified, not assumed.

        Uses a real session login: force_authenticate skips the session entirely, so it
        would never trigger the header and the test would prove nothing.
        """
        self.client.force_login(self.user)
        for url in self.private_read_urls():
            with self.subTest(url=url):
                response = self.client.get(url)
                vary = {v.strip().lower() for v in response.get('Vary', '').split(',')}
                self.assertIn('cookie', vary)


@override_settings(ALLOWED_HOSTS=['.railway.app'])
class ProxiedCsrfTests(APITestCase):
    """Writes arriving through the Vercel rewrite must pass Django's CSRF origin check.

    Behind the proxy the browser's Origin is the Vercel domain while Host is Railway's.
    Django refuses that mismatch unless the origin is in CSRF_TRUSTED_ORIGINS, and the
    failure is a 403 on every write for a logged-in user -- reads keep working, so it is
    easy to ship without noticing.
    """

    RAILWAY_HOST = 'mixology-app-production.up.railway.app'

    def setUp(self):
        self.client = APIClient(enforce_csrf_checks=True)
        # The admin login page is what hands the browser its csrftoken cookie.
        self.client.get('/admin/login/', secure=True, HTTP_HOST=self.RAILWAY_HOST)
        self.csrf_token = self.client.cookies['csrftoken'].value
        self.client.force_login(
            get_user_model().objects.create_user(username='tester', email='tester@example.com')
        )

    def post_category(self, origin):
        return self.client.post(
            '/api/categories/',
            {'name': 'Gin'},
            format='json',
            secure=True,
            HTTP_HOST=self.RAILWAY_HOST,
            HTTP_ORIGIN=origin,
            HTTP_X_CSRFTOKEN=self.csrf_token,
        )

    def test_write_from_the_vercel_origin_is_accepted(self):
        response = self.post_category('https://thebarcart.vercel.app')
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    def test_write_from_an_unlisted_origin_is_refused(self):
        response = self.post_category('https://evil.example')
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn('Origin checking failed', response.data['detail'])


class AdminStaticFilesTests(TestCase):
    """The admin's stylesheet must be served with DEBUG off, as it is in production.

    The test runner forces DEBUG off, so this exercises the same path gunicorn does. Until
    WhiteNoise was added this was a 404 and the production admin was unstyled HTML.
    """

    def test_admin_stylesheet_is_served(self):
        response = self.client.get('/static/admin/css/base.css')
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response['Content-Type'].split(';')[0], 'text/css')

    def test_unknown_static_path_is_a_404(self):
        response = self.client.get('/static/admin/css/does-not-exist.css')
        self.assertEqual(response.status_code, 404)


class OwnerBackfillMigrationTests(TransactionTestCase):
    """Migration 0011 hands every pre-existing row to the app's original user.

    Runs the real migration against rows created at the 0010 schema, because the thing
    worth pinning is what happens to a database that already has data in it.
    """

    BEFORE = [('cocktails', '0010_add_nullable_owner')]
    AFTER = [('cocktails', '0011_backfill_owner')]

    def setUp(self):
        self.executor = MigrationExecutor(connection)
        # Rewind accounts too, to the migration this state's User model comes from. Otherwise
        # the table keeps columns added since (avatar_glass, say) that the old model can't fill.
        graph = self.executor.loader.graph
        accounts = [node for node in graph.forwards_plan(self.BEFORE[0]) if node[0] == 'accounts'][-1]
        self.executor.migrate(self.BEFORE + [accounts])
        self.executor = MigrationExecutor(connection)
        self.old_apps = self.executor.loader.project_state(self.BEFORE).apps

    def tearDown(self):
        # Leave the schema fully migrated for whatever test runs next. Flush first: rows a
        # test left unowned would make the backfill refuse to run here too.
        call_command('flush', verbosity=0, interactive=False)
        executor = MigrationExecutor(connection)
        executor.migrate(executor.loader.graph.leaf_nodes())

    def create_unowned_rows(self):
        get = lambda name: self.old_apps.get_model('cocktails', name)
        category = get('IngredientCategory').objects.create(name='Gin')
        ingredient = get('Ingredient').objects.create(name='Plymouth Gin', category=category)
        get('Recipe').objects.create(name='Martini')
        get('Menu').objects.create(name='Friday Night')
        get('BuyListItem').objects.create(ingredient=ingredient)

    def run_backfill(self):
        executor = MigrationExecutor(connection)
        executor.migrate(self.AFTER)
        return executor.loader.project_state(self.AFTER).apps

    def test_existing_rows_go_to_the_original_user_not_the_superuser(self):
        User = self.old_apps.get_model('accounts', 'User')
        User.objects.create(username='admin', email='admin@example.com', is_superuser=True, is_staff=True)
        owner = User.objects.create(username='walkingtowork', email='walkingtowork@example.com')
        self.create_unowned_rows()

        new_apps = self.run_backfill()

        for name in ['IngredientCategory', 'Ingredient', 'Recipe', 'Menu', 'BuyListItem']:
            with self.subTest(model=name):
                rows = new_apps.get_model('cocktails', name).objects
                self.assertEqual(rows.count(), 1)
                self.assertEqual(rows.filter(owner_id=owner.id).count(), 1)

    def test_rows_that_already_have_an_owner_are_left_alone(self):
        User = self.old_apps.get_model('accounts', 'User')
        User.objects.create(username='walkingtowork', email='walkingtowork@example.com')
        friend = User.objects.create(username='friend', email='friend@example.com')
        self.old_apps.get_model('cocktails', 'Recipe').objects.create(name='Negroni', owner=friend)

        new_apps = self.run_backfill()

        recipe = new_apps.get_model('cocktails', 'Recipe').objects.get(name='Negroni')
        self.assertEqual(recipe.owner_id, friend.id)

    def test_empty_database_needs_no_account(self):
        """CI and fresh checkouts have no rows and no users; migrate must still succeed."""
        self.run_backfill()

    def test_missing_account_fails_loudly_instead_of_skipping(self):
        self.create_unowned_rows()
        with self.assertRaisesMessage(RuntimeError, "no user named 'walkingtowork'"):
            self.run_backfill()


class OwnerRebackfillMigrationTests(OwnerBackfillMigrationTests):
    """Migration 0012 runs the same backfill again, for rows created after 0011.

    Nothing set an owner on create between the two, so those rows arrive unowned. Every
    case that matters for 0011 matters here too, so this reruns them one migration later.
    """

    BEFORE = [('cocktails', '0011_backfill_owner')]
    AFTER = [('cocktails', '0012_backfill_owner_again')]


class CloneUserDataCommandTests(TwoUserAPITestCase):
    """`clone_user_data` copies one bar to another account and touches no one else's rows."""

    def setUp(self):
        super().setUp()
        self.demo = get_user_model().objects.create_user(username='demo', email='demo@example.com')
        Order.objects.create(recipe=self.theirs['recipe'], menu=self.theirs['menu'], guest_name='Sam')

    def clone(self, *args):
        call_command('clone_user_data', *args, stdout=StringIO())

    def test_copies_every_owned_row_to_the_target(self):
        self.clone('other', 'demo')

        self.assertEqual(
            sorted(IngredientCategory.objects.filter(owner=self.demo).values_list('name', flat=True)),
            ['Agave', 'Rum'],
        )
        smith = Ingredient.objects.get(owner=self.demo, name='Smith & Cross')
        self.assertEqual(smith.category.owner, self.demo)
        self.assertTrue(Ingredient.objects.get(owner=self.demo, name='Rum').is_generic)

        recipe = Recipe.objects.get(owner=self.demo, name='Daiquiri')
        self.assertEqual(list(recipe.ingredients.all()), [smith])

        menu = Menu.objects.get(owner=self.demo, name='Tiki Night')
        self.assertTrue(menu.is_published)
        self.assertNotEqual(menu.share_token, self.theirs['menu'].share_token)
        self.assertEqual([item.recipe for item in menu.items.all()], [recipe])
        self.assertFalse(menu.orders.exists())

        self.assertEqual(BuyListItem.objects.get(owner=self.demo).ingredient, smith)

    def test_copies_every_field(self):
        """Fills in every plain field of the source's rows, so one added to a model later and
        forgotten in the command fails here."""
        left_out = {'id', 'share_token', 'created_at', 'updated_at', 'added_at'}

        def plain_fields(model):
            return [f for f in model._meta.concrete_fields if not f.is_relation and f.name not in left_out]

        def filled(field):
            if field.choices:
                return next(value for value, _ in reversed(field.choices) if value != field.get_default())
            if isinstance(field, models.BooleanField):
                return not field.get_default()
            if isinstance(field, models.URLField):
                return 'https://example.com/copied'
            return f'Copied {field.name}' if isinstance(field, (models.CharField, models.TextField)) else 7

        copied = [IngredientCategory, Ingredient, Recipe, RecipeIngredient, Menu, MenuItem, BuyListItem]
        parents = {RecipeIngredient: 'recipe__owner', MenuItem: 'menu__owner'}
        for model in copied:
            row = model.objects.filter(**{parents.get(model, 'owner'): self.other}).first()
            model.objects.filter(pk=row.pk).update(**{f.name: filled(f) for f in plain_fields(model)})

        self.clone('other', 'demo')

        for model in copied:
            owned = model.objects.filter(**{parents.get(model, 'owner'): self.demo})
            for field in plain_fields(model):
                with self.subTest(model=model.__name__, field=field.name):
                    self.assertIn(filled(field), owned.values_list(field.name, flat=True))

    def test_leaves_the_source_and_other_users_alone(self):
        self.clone('other', 'demo')
        self.clone('other', 'demo', '--reset')

        for owner, bar in [(self.other, self.theirs), (self.user, self.mine)]:
            with self.subTest(owner=owner.username):
                self.assertEqual(Recipe.objects.filter(owner=owner).count(), 1)
                self.assertEqual(Menu.objects.filter(owner=owner).count(), 1)
                self.assertEqual(bar['menu'].items.count(), 1)
        self.assertEqual(self.theirs['menu'].orders.count(), 1)

    def test_reset_replaces_the_targets_data(self):
        self.clone('other', 'demo')
        Recipe.objects.create(owner=self.demo, name='Scratch Test')

        self.clone('other', 'demo', '--reset')

        self.assertEqual(
            list(Recipe.objects.filter(owner=self.demo).values_list('name', flat=True)),
            ['Daiquiri'],
        )

    def test_refuses_to_merge_into_a_target_with_data(self):
        self.clone('other', 'demo')
        with self.assertRaisesMessage(CommandError, 'Use --reset'):
            self.clone('other', 'demo')
        self.assertEqual(Recipe.objects.filter(owner=self.demo).count(), 1)

    def test_refuses_bad_targets(self):
        get_user_model().objects.create_superuser(username='admin', email='admin@example.com')
        for args, message in [
            (('other', 'admin', '--reset'), 'staff account'),
            (('other', 'other'), 'same user'),
            (('other', 'nobody'), 'No user'),
        ]:
            with self.subTest(args=args), self.assertRaisesMessage(CommandError, message):
                self.clone(*args)
        self.assertEqual(Recipe.objects.filter(owner=self.other).count(), 1)


class StarterBarTests(TwoUserAPITestCase):
    """The eight drinks offered to an account that has none, once."""

    def setUp(self):
        super().setUp()
        self.new = get_user_model().objects.create_user(username='new', email='new@example.com')
        self.client.force_authenticate(user=self.new)

    def offered(self):
        # A fresh copy of the user, as every real request has.
        self.client.force_authenticate(user=get_user_model().objects.get(pk=self.new.pk))
        in_session = self.client.get('/api/auth/session/').data['user']['offer_starter_bar']
        self.assertEqual(self.client.get('/api/starter-bar/').data['offered'], in_session)
        return in_session

    def add(self, *have):
        return self.client.post('/api/starter-bar/', {'have': have}, format='json')

    def test_adds_the_drinks_with_only_the_ticked_ingredients_in_stock(self):
        self.assertTrue(self.offered())
        self.assertEqual(self.add('Gin', 'Campari').status_code, status.HTTP_204_NO_CONTENT)

        recipes = {r['name']: r for r in self.client.get('/api/recipes/').data}
        self.assertEqual(set(recipes), {d['name'] for d in DRINKS})
        negroni = recipes['Negroni']
        self.assertEqual((negroni['glass'], negroni['garnish']), ('rocks', 'Orange peel'))
        self.assertEqual(
            {(i['ingredient']['name'], i['amount'], i['unit'], i['ingredient']['stock_level'])
             for i in negroni['ingredients']},
            {('Gin', 1, 'oz', 100), ('Campari', 1, 'oz', 100), ('Sweet vermouth', 1, 'oz', 0)},
        )
        mine = Ingredient.objects.filter(owner=self.new)
        self.assertEqual(mine.count(), 15)
        self.assertFalse(mine.filter(category=None).exists())
        self.assertFalse(mine.exclude(category__owner=self.new).exists())
        self.assertFalse(self.offered())

    def test_every_drink_is_valid(self):
        """Written straight to the database, so nothing else checks these against the choices."""
        self.add()
        for recipe in Recipe.objects.filter(owner=self.new):
            recipe.full_clean()
        for line in RecipeIngredient.objects.filter(recipe__owner=self.new):
            line.full_clean()
        used = {name for drink in DRINKS for name, _, _ in drink['ingredients']}
        self.assertEqual(used, set(STARTER_INGREDIENTS))

    def test_can_only_be_added_once(self):
        self.add()
        Recipe.objects.filter(owner=self.new).delete()
        self.assertFalse(self.offered())
        self.assertEqual(self.add().status_code, status.HTTP_409_CONFLICT)
        self.assertFalse(Recipe.objects.filter(owner=self.new).exists())

    def test_turned_down_is_never_offered_again(self):
        self.assertEqual(self.client.post('/api/starter-bar/decline/').status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(self.offered())
        self.assertEqual(self.add().status_code, status.HTTP_409_CONFLICT)
        self.assertFalse(Recipe.objects.filter(owner=self.new).exists())

    def test_an_account_with_recipes_is_not_offered_it(self):
        Recipe.objects.create(owner=self.new, name='Mine')
        self.assertFalse(self.offered())
        self.assertEqual(self.add().status_code, status.HTTP_409_CONFLICT)

    def test_uses_ingredients_already_in_the_bar(self):
        shelf = IngredientCategory.objects.create(owner=self.new, name='citrus')
        gin = Ingredient.objects.create(owner=self.new, name='gin', stock_level=50)
        lime = Ingredient.objects.create(owner=self.new, name='Lime Juice', stock_level=0)
        self.add('Gin', 'Lime juice', 'Lemon juice')
        for ingredient, level in ((gin, 50), (lime, 100)):   # half a bottle stays half a bottle
            ingredient.refresh_from_db()
            self.assertEqual(ingredient.stock_level, level)
        self.assertEqual(Ingredient.objects.filter(owner=self.new).count(), 15)
        self.assertEqual(Ingredient.objects.get(owner=self.new, name='Lemon juice').category, shelf)

    def test_leaves_everyone_elses_bar_alone(self):
        before = [model.objects.exclude(owner=self.new).count() for model in (Recipe, Ingredient, IngredientCategory)]
        self.add('Gin')
        after = [model.objects.exclude(owner=self.new).count() for model in (Recipe, Ingredient, IngredientCategory)]
        self.assertEqual(after, before)
        self.assertFalse(
            RecipeIngredient.objects.filter(recipe__owner=self.new).exclude(ingredient__owner=self.new).exists()
        )

    def test_refuses_an_unknown_ingredient_and_adds_nothing(self):
        for body in ({'have': ['Smith & Cross']}, {'have': 'Gin'}, {}):
            with self.subTest(body=body):
                response = self.client.post('/api/starter-bar/', body, format='json')
                self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(self.offered())

    def test_needs_signing_in(self):
        self.client.force_authenticate(user=None)
        for url in ('/api/starter-bar/', '/api/starter-bar/decline/'):
            self.assertEqual(self.client.post(url, {'have': []}, format='json').status_code, status.HTTP_401_UNAUTHORIZED)


class TidyIngredientsCommandTests(TestCase):
    """manage.py tidy_ingredients: merge duplicates and file ingredients into categories."""

    def setUp(self):
        User = get_user_model()
        self.me = User.objects.create_user(username='host', email='host@example.com')
        self.them = User.objects.create_user(username='friend', email='friend@example.com')
        mk = lambda name, owner=None, **kw: Ingredient.objects.create(owner=owner or self.me, name=name, **kw)
        self.lemon = mk('Lemon Juice', stock_level=25)
        self.lemon_lower = mk('Lemon juice', stock_level=100)
        self.lemon_bare = mk('Lemon')
        self.bitters = mk('Angostura bitters')
        self.whiskey_cat = IngredientCategory.objects.create(owner=self.me, name='Irish Whiskey')
        self.whiskey = mk('Irish Whiskey', category=self.whiskey_cat, is_generic=True)
        self.theirs = mk('Lemon juice', owner=self.them)   # same name, other bar: never touched
        self.sour = Recipe.objects.create(owner=self.me, name='Whiskey Sour')
        RecipeIngredient.objects.create(recipe=self.sour, ingredient=self.lemon_lower, amount=0.75, unit='oz')
        self.gimlet = Recipe.objects.create(owner=self.me, name='Lemon Drop')
        RecipeIngredient.objects.create(recipe=self.gimlet, ingredient=self.lemon_bare, amount=1, unit='oz')
        BuyListItem.objects.create(owner=self.me, ingredient=self.lemon_lower)

    def run_plan(self, plan, apply=True):
        with tempfile.NamedTemporaryFile('w', suffix='.json', delete=False) as f:
            json.dump(plan, f)
        out = StringIO()
        args = ['tidy_ingredients', '--owner', 'host', '--plan', f.name] + (['--apply'] if apply else [])
        call_command(*args, stdout=out)
        return out.getvalue()

    PLAN = {
        'merge': {'Lemon Juice': ['Lemon juice', 'Lemon']},
        'categories': {'Citrus & Juices': ['Lemon Juice'], 'Bitters': ['Angostura bitters', 'Peychaud']},
    }

    def test_merges_duplicates_into_the_target(self):
        self.run_plan(self.PLAN)
        names = set(Ingredient.objects.filter(owner=self.me).values_list('name', flat=True))
        self.assertEqual(names, {'Lemon Juice', 'Angostura bitters', 'Irish Whiskey'})
        self.assertEqual(RecipeIngredient.objects.get(recipe=self.sour).ingredient, self.lemon)
        self.assertEqual(RecipeIngredient.objects.get(recipe=self.gimlet).ingredient, self.lemon)
        self.assertEqual(BuyListItem.objects.get(owner=self.me).ingredient, self.lemon)
        self.lemon.refresh_from_db()
        self.assertEqual(self.lemon.stock_level, 100)   # the higher of the two

    def test_files_ingredients_creating_categories_without_a_generic_ingredient(self):
        out = self.run_plan(self.PLAN)
        self.lemon.refresh_from_db()
        self.bitters.refresh_from_db()
        self.assertEqual(self.lemon.category.name, 'Citrus & Juices')
        self.assertEqual(self.bitters.category.name, 'Bitters')
        self.assertFalse(Ingredient.objects.filter(owner=self.me, name__in=['Bitters', 'Citrus & Juices']).exists())
        self.assertIn('"Peychaud" not found', out)

    def test_uses_an_existing_category_whatever_its_case(self):
        self.run_plan({'categories': {'irish whiskey': ['Angostura bitters']}})
        self.bitters.refresh_from_db()
        self.assertEqual(self.bitters.category, self.whiskey_cat)
        self.assertEqual(IngredientCategory.objects.filter(owner=self.me).count(), 1)

    def test_a_dry_run_reports_but_changes_nothing(self):
        out = self.run_plan(self.PLAN, apply=False)
        self.assertIn('Dry run', out)
        self.assertIn('Merged 2 duplicate ingredient(s).', out)
        self.assertEqual(Ingredient.objects.filter(owner=self.me).count(), 5)
        self.assertFalse(IngredientCategory.objects.filter(owner=self.me, name='Bitters').exists())

    def test_stops_without_changing_anything_when_a_recipe_uses_both(self):
        RecipeIngredient.objects.create(recipe=self.sour, ingredient=self.lemon, amount=0.25, unit='oz')
        with self.assertRaisesMessage(CommandError, 'are both in: Whiskey Sour'):
            self.run_plan(self.PLAN)
        self.assertTrue(Ingredient.objects.filter(pk=self.lemon_lower.pk).exists())
        self.assertFalse(IngredientCategory.objects.filter(owner=self.me, name='Bitters').exists())

    def test_never_touches_another_users_bar(self):
        self.run_plan(self.PLAN)
        self.theirs.refresh_from_db()
        self.assertIsNone(self.theirs.category)
        self.assertFalse(IngredientCategory.objects.filter(owner=self.them).exists())

    def test_leaves_a_generic_ingredient_in_its_own_category(self):
        out = self.run_plan({'categories': {'Bitters': ['Irish Whiskey']}})
        self.whiskey.refresh_from_db()
        self.assertEqual(self.whiskey.category, self.whiskey_cat)
        self.assertIn('generic ingredient of its own category', out)

    def test_refuses_a_missing_merge_target(self):
        with self.assertRaisesMessage(CommandError, 'Merge target "Lime Juice" not found'):
            self.run_plan({'merge': {'Lime Juice': ['Lime']}})


class VideoIdTests(TestCase):
    """Which links are to a YouTube video. The id is all that's ever used of one."""

    def test_reads_the_ways_a_video_is_linked(self):
        for link in [
            'https://www.youtube.com/watch?v=HFjhSfW1kR0',
            'https://www.youtube.com/watch?list=PL123&v=HFjhSfW1kR0&t=42s',
            'https://youtu.be/HFjhSfW1kR0?si=abc',
            'youtu.be/HFjhSfW1kR0',
            'https://m.youtube.com/watch?v=HFjhSfW1kR0',
            'https://youtube.com/shorts/HFjhSfW1kR0?feature=share',
            '  https://www.youtube.com/live/HFjhSfW1kR0  ',
        ]:
            with self.subTest(link):
                self.assertEqual(video_id(link), 'HFjhSfW1kR0')

    def test_refuses_everything_else(self):
        for link in [
            'https://example.com/watch?v=HFjhSfW1kR0',
            'https://youtube.com.example.com/watch?v=HFjhSfW1kR0',
            'https://www.youtube.com/@DereksDrinks',
            'https://www.youtube.com/playlist?list=PL123',
            'https://www.youtube.com/watch?v=HFjhSfW1kR0%26key=x',
            'ftp://youtu.be/HFjhSfW1kR0',
            'http://[bad',
            'daiquiri',
        ]:
            with self.subTest(link):
                self.assertIsNone(video_id(link))


@override_settings(YOUTUBE_API_KEY='test-key')
class VideoLinkTests(AuthenticatedAPITestCase):
    LINK = 'https://youtu.be/HFjhSfW1kR0?si=abc'

    def setUp(self):
        super().setUp()
        cache.clear()   # the rate limit's count
        self.addCleanup(cache.clear)
        patcher = mock.patch('cocktails.video_link.urlopen')
        self.urlopen = patcher.start()
        self.addCleanup(patcher.stop)

    def answer(self, body):
        self.urlopen.return_value = BytesIO(json.dumps(body).encode())

    def read(self, url=LINK):
        return self.client.post('/api/video-link/', {'url': url}, format='json')

    def test_returns_the_title_description_and_plain_address(self):
        self.answer({'items': [{'snippet': {'title': 'Daiquiri', 'description': '2 oz rum', 'channelTitle': 'x'}}]})
        response = self.read()
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data, {
            'url': 'https://www.youtube.com/watch?v=HFjhSfW1kR0', 'title': 'Daiquiri', 'description': '2 oz rum',
        })
        self.assertNotIn('public', response.headers.get('Cache-Control', ''))

    def test_asks_only_youtubes_api_with_the_key_out_of_the_address(self):
        self.answer({'items': []})
        self.read()
        asked = self.urlopen.call_args.args[0]
        self.assertEqual(asked.full_url, 'https://www.googleapis.com/youtube/v3/videos?part=snippet&id=HFjhSfW1kR0')
        self.assertEqual(asked.get_header('X-goog-api-key'), 'test-key')

    def test_a_private_or_deleted_video_is_not_found(self):
        self.answer({'items': []})
        response = self.read()
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)
        self.assertIn('private or deleted', response.data['detail'])

    def test_a_link_to_something_else_is_refused_without_asking(self):
        response = self.read('https://example.com/recipe')
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("isn't a link to a YouTube video", response.data['detail'])
        self.urlopen.assert_not_called()

    def test_a_refusal_or_no_answer_says_so_without_the_details(self):
        refused = HTTPError('https://x', 403, 'Forbidden', {}, BytesIO(b'{"error": "quotaExceeded"}'))
        for error in [refused, URLError('no route'), TimeoutError()]:
            with self.subTest(repr(error)), self.assertLogs('cocktails.video_link', 'WARNING'):
                self.urlopen.side_effect = error
                response = self.read()
                self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
                self.assertNotIn('quota', response.data['detail'])

    @override_settings(YOUTUBE_API_KEY='')
    def test_without_a_key_it_says_links_are_not_set_up(self):
        response = self.read()
        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertIn("isn't set up", response.data['detail'])
        self.urlopen.assert_not_called()

    def test_needs_signing_in(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.read().status_code, status.HTTP_401_UNAUTHORIZED)
        self.urlopen.assert_not_called()

    def test_is_limited_per_account(self):
        with mock.patch('backend.throttling.VideoLinkThrottle.get_rate', return_value='2/hour'):
            codes = [self.read('https://example.com').status_code for _ in range(3)]
        self.assertEqual(codes, [400, 400, 429])
