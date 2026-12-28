import json

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from cocktails.models import BuyListItem, Ingredient, IngredientCategory, RecipeIngredient


class Command(BaseCommand):
    """Merge duplicate ingredients and file ingredients into categories, from a plan file.

    For tidying one person's bar in one go. The plan is a JSON file, kept outside the
    repository (it lists someone's bar):

        {
          "merge": {"Lemon Juice": ["Lemon juice", "Lemon"]},
          "categories": {"Bitters": ["Angostura bitters", "Orange bitters"]}
        }

    Names match exactly, case included, because duplicates often differ only by case.
    Merges run first, so "categories" can name a merge's target.

    - A merge points every recipe line and the buy list at the target, keeps the higher
      stock level of the two, and deletes the duplicate. If a recipe uses both, it stops:
      the recipe would list one ingredient twice, so fix that recipe first.
    - A category that doesn't exist yet is created, without the generic ingredient the API
      would add (nobody wants an ingredient called "Syrups & Sweeteners").
    - A generic ingredient stays in its own category.

    Every query is filtered by the owner. Without --apply it is a dry run: the same work in a
    transaction that is rolled back, so the report is exactly what --apply would do.
    """

    help = 'Merge duplicate ingredients and set categories for one user, from a JSON plan.'

    def add_arguments(self, parser):
        parser.add_argument('--owner', required=True, help='Username whose bar to tidy')
        parser.add_argument('--plan', required=True, help='Path to the JSON plan')
        parser.add_argument('--apply', action='store_true', help='Make the changes (otherwise a dry run)')

    def handle(self, owner, plan, apply, **options):
        try:
            user = get_user_model().objects.get(username__iexact=owner)
        except get_user_model().DoesNotExist:
            raise CommandError(f'No user "{owner}".')
        try:
            with open(plan, encoding='utf-8') as f:
                data = json.load(f)
        except (OSError, json.JSONDecodeError) as e:
            raise CommandError(f'Could not read the plan: {e}')
        unknown = set(data) - {'merge', 'categories'}
        if unknown:
            raise CommandError(f'Unknown keys in the plan: {", ".join(sorted(unknown))}')

        self.user = user
        self.notes = []
        with transaction.atomic():
            merged = self.merge(data.get('merge', {}))
            filed, created = self.file_categories(data.get('categories', {}))
            left = list(
                Ingredient.objects.filter(owner=user, category__isnull=True).values_list('name', flat=True)
            )
            if not apply:
                transaction.set_rollback(True)

        heading = 'Done' if apply else 'Dry run (nothing changed; add --apply to make these changes)'
        self.stdout.write(self.style.SUCCESS(f'{heading} for {user.username}:'))
        self.stdout.write(f'  Merged {merged} duplicate ingredient(s).')
        self.stdout.write(f'  Created {len(created)} categor{"y" if len(created) == 1 else "ies"}'
                          + (f': {", ".join(created)}' if created else '.'))
        self.stdout.write(f'  Set the category of {filed} ingredient(s).')
        for note in self.notes:
            self.stdout.write(f'  - {note}')
        if left:
            self.stdout.write(self.style.WARNING(
                f'  Still without a category ({len(left)}): {", ".join(sorted(left, key=str.lower))}'
            ))

    def ingredient(self, name):
        return Ingredient.objects.filter(owner=self.user, name=name).first()

    def merge(self, merges):
        count = 0
        for target_name, sources in merges.items():
            target = self.ingredient(target_name)
            if not target:
                raise CommandError(f'Merge target "{target_name}" not found. Nothing was changed.')
            for source_name in sources:
                source = self.ingredient(source_name)
                if not source:
                    self.notes.append(f'"{source_name}" not found, so not merged into "{target_name}".')
                    continue
                if source == target:
                    raise CommandError(f'"{source_name}" is listed as a duplicate of itself.')

                # A recipe that uses both would list the target twice (unique per recipe).
                both = (
                    RecipeIngredient.objects.filter(recipe__owner=self.user, ingredient=source)
                    .filter(recipe__recipe_ingredients__ingredient=target)
                    .values_list('recipe__name', flat=True)
                )
                if both:
                    raise CommandError(
                        f'"{source_name}" and "{target_name}" are both in: {", ".join(both)}. '
                        'Combine them in those recipes first. Nothing was changed.'
                    )

                lines = RecipeIngredient.objects.filter(recipe__owner=self.user, ingredient=source)
                moved = lines.update(ingredient=target)

                source_item = BuyListItem.objects.filter(owner=self.user, ingredient=source).first()
                if source_item:
                    if BuyListItem.objects.filter(owner=self.user, ingredient=target).exists():
                        source_item.delete()
                    else:
                        source_item.ingredient = target
                        source_item.save(update_fields=['ingredient'])

                if source.stock_level > target.stock_level:
                    target.stock_level = source.stock_level
                    target.save(update_fields=['stock_level'])

                source.delete()
                count += 1
                self.notes.append(f'Merged "{source_name}" into "{target_name}" ({moved} recipe line(s) moved).')
        return count

    def file_categories(self, categories):
        filed = 0
        created = []
        for category_name, names in categories.items():
            category = IngredientCategory.objects.filter(owner=self.user, name__iexact=category_name).first()
            if not category:
                category = IngredientCategory.objects.create(owner=self.user, name=category_name)
                created.append(category_name)
            for name in names:
                ingredient = self.ingredient(name)
                if not ingredient:
                    self.notes.append(f'"{name}" not found, so not filed under "{category_name}".')
                    continue
                if ingredient.is_generic and ingredient.category_id and ingredient.category_id != category.id:
                    self.notes.append(f'"{name}" is the generic ingredient of its own category; left there.')
                    continue
                if ingredient.category_id != category.id:
                    ingredient.category = category
                    ingredient.save(update_fields=['category'])
                    filed += 1
        return filed, created
