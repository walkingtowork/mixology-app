"""The starter bar: a few classic drinks offered to a new account, once.

The account says which ingredients it has; the rest are added as empty bottles, so "Can make
now" is right from the start. The answer is kept on the user (`User.starter_bar`), so it is
never offered again, whether it was added or turned down.
"""
from django.contrib.auth import get_user_model
from django.db import transaction
from rest_framework import exceptions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Ingredient, IngredientCategory, Recipe, RecipeIngredient

# Every ingredient, with its category. One named after its category stands for any of it.
INGREDIENTS = {
    'Bourbon': 'Whiskey',
    'Gin': 'Gin',
    'Light rum': 'Rum',
    'Tequila': 'Tequila',
    'Campari': 'Amari & Aperitivi',
    'Sweet vermouth': 'Vermouth & Fortified Wine',
    'Coffee liqueur': 'Liqueurs',
    'Orange liqueur': 'Liqueurs',
    'Angostura bitters': 'Bitters',
    'Lemon juice': 'Citrus',
    'Lime juice': 'Citrus',
    'Simple syrup': 'Syrups & Sweeteners',
    'Egg white': 'Dairy & Eggs',
    'Espresso': 'Coffee & Tea',
    'Soda water': 'Mixers',
}

DRINKS = [
    {
        'name': 'Old Fashioned', 'glass': 'old_fashioned', 'garnish': 'Orange peel',
        'notes': 'Stir in a mixing glass with ice until cold, then strain over a large ice cube. '
                 'Squeeze the orange peel over the top and drop it in.',
        'ingredients': [('Bourbon', 2, 'oz'), ('Simple syrup', 0.25, 'oz'), ('Angostura bitters', 2, 'dash')],
    },
    {
        'name': 'Whiskey Sour', 'glass': 'rocks', 'garnish': 'Cherry',
        'notes': 'Shake in a cocktail shaker without ice to froth the egg white, then again with ice. Strain over fresh ice.',
        'ingredients': [
            ('Bourbon', 2, 'oz'), ('Lemon juice', 0.75, 'oz'), ('Simple syrup', 0.75, 'oz'), ('Egg white', 0.5, 'oz'),
        ],
    },
    {
        'name': 'Manhattan', 'glass': 'coupe', 'garnish': 'Cherry',
        'notes': 'Stir in a mixing glass with ice until cold, then strain into a chilled coupe.',
        'ingredients': [('Bourbon', 2, 'oz'), ('Sweet vermouth', 1, 'oz'), ('Angostura bitters', 2, 'dash')],
    },
    {
        'name': 'Negroni', 'glass': 'rocks', 'garnish': 'Orange peel',
        'notes': 'Stir in a mixing glass with ice until cold, then strain over a large ice cube.',
        'ingredients': [('Gin', 1, 'oz'), ('Campari', 1, 'oz'), ('Sweet vermouth', 1, 'oz')],
    },
    {
        'name': 'Gin Fizz', 'glass': 'collins', 'garnish': 'Lemon wheel',
        'notes': 'Shake everything but the soda water in a cocktail shaker without ice, then again with ice. '
                 'Strain into the glass and top with the soda water.',
        'ingredients': [
            ('Gin', 2, 'oz'), ('Lemon juice', 1, 'oz'), ('Simple syrup', 0.75, 'oz'),
            ('Egg white', 0.5, 'oz'), ('Soda water', 1, 'oz'),
        ],
    },
    {
        'name': 'Rum Espresso Martini', 'glass': 'martini', 'garnish': 'Three coffee beans',
        'notes': 'Shake hard in a cocktail shaker with ice while the espresso is fresh, then double strain into a chilled glass.',
        'ingredients': [
            ('Light rum', 2, 'oz'), ('Espresso', 1, 'oz'), ('Coffee liqueur', 0.5, 'oz'), ('Simple syrup', 0.25, 'oz'),
        ],
    },
    {
        'name': 'Daiquiri', 'glass': 'coupe', 'garnish': 'Lime wheel',
        'notes': 'Shake in a cocktail shaker with ice, then double strain into a chilled coupe.',
        'ingredients': [('Light rum', 2, 'oz'), ('Lime juice', 1, 'oz'), ('Simple syrup', 0.75, 'oz')],
    },
    {
        'name': 'Margarita', 'glass': 'rocks', 'garnish': 'Salt rim, lime wedge',
        'notes': 'Salt the rim of the glass. Shake in a cocktail shaker with ice, then strain over fresh ice.',
        'ingredients': [('Tequila', 2, 'oz'), ('Orange liqueur', 1, 'oz'), ('Lime juice', 1, 'oz')],
    },
]


def is_offered(user):
    """Not answered yet, and nothing in the library: whoever has recipes doesn't need it."""
    return not user.starter_bar and not Recipe.objects.filter(owner=user).exists()


class HaveSerializer(serializers.Serializer):
    have = serializers.ListField(child=serializers.ChoiceField(choices=list(INGREDIENTS)))


def answer(request, value):
    """Record the answer on the requester's own row, locked: a second tap waits, then is refused."""
    user = get_user_model().objects.select_for_update().get(pk=request.user.pk)
    if not is_offered(user):
        raise AlreadyAnswered()
    user.starter_bar = value
    user.save(update_fields=['starter_bar'])
    return user


class AlreadyAnswered(exceptions.APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = 'The starter bar has already been added or turned down, or you have recipes of your own.'


def add_starter_bar(owner, have):
    """Create the drinks for `owner`, using any category or ingredient of theirs by the same name."""
    ingredients = {}
    for name, category_name in INGREDIENTS.items():
        ingredient = Ingredient.objects.filter(owner=owner, name__iexact=name).first()
        if ingredient is None:
            category = (
                IngredientCategory.objects.filter(owner=owner, name__iexact=category_name).first()
                or IngredientCategory.objects.create(owner=owner, name=category_name)
            )
            ingredient = Ingredient.objects.create(
                owner=owner, name=name, category=category, is_generic=name == category_name,
                stock_level=100 if name in have else 0,
            )
        elif name in have and ingredient.stock_level == 0:
            ingredient.stock_level = 100
            ingredient.save(update_fields=['stock_level'])
        ingredients[name] = ingredient

    for drink in DRINKS:
        recipe = Recipe.objects.create(
            owner=owner, name=drink['name'], glass=drink['glass'], garnish=drink['garnish'], notes=drink['notes'],
        )
        RecipeIngredient.objects.bulk_create(
            RecipeIngredient(recipe=recipe, ingredient=ingredients[name], amount=amount, unit=unit)
            for name, amount, unit in drink['ingredients']
        )


class StarterBarView(APIView):
    """What is in the starter bar and whether it is on offer (GET), or add it (POST)."""

    def get(self, request):
        return Response({
            'offered': is_offered(request.user),
            'ingredients': [{'name': n, 'category': {'name': c}} for n, c in INGREDIENTS.items()],
            'drinks': [{
                'name': drink['name'],
                'glass': drink['glass'],
                'garnish': drink['garnish'],
                'ingredients': [
                    {'ingredient': {'name': n, 'category': {'name': INGREDIENTS[n]}}, 'amount': amount, 'unit': unit}
                    for n, amount, unit in drink['ingredients']
                ],
            } for drink in DRINKS],
        })

    @transaction.atomic
    def post(self, request):
        serializer = HaveSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = answer(request, 'added')
        add_starter_bar(user, set(serializer.validated_data['have']))
        return Response(status=status.HTTP_204_NO_CONTENT)


class DeclineStarterBarView(APIView):
    """Turn it down, for good."""

    @transaction.atomic
    def post(self, request):
        answer(request, 'declined')
        return Response(status=status.HTTP_204_NO_CONTENT)
