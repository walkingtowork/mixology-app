from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    IngredientViewSet, RecipeViewSet, IngredientCategoryViewSet,
    MenuViewSet, MenuItemViewSet, BuyListViewSet, PublicMenuView, OrderViewSet,
    GuestOrderListView, GuestOrderDetailView,
)
from .starter_bar import DeclineStarterBarView, StarterBarView
from .video_link import VideoLinkView

router = DefaultRouter()
router.register(r'ingredients', IngredientViewSet, basename='ingredient')
router.register(r'recipes', RecipeViewSet, basename='recipe')
router.register(r'categories', IngredientCategoryViewSet, basename='category')
router.register(r'menus', MenuViewSet, basename='menu')
router.register(r'menu-items', MenuItemViewSet, basename='menuitem')
router.register(r'buy-list', BuyListViewSet, basename='buylist')
router.register(r'orders', OrderViewSet, basename='order')

urlpatterns = [
    path('', include(router.urls)),
    path('starter-bar/', StarterBarView.as_view(), name='starter-bar'),
    path('starter-bar/decline/', DeclineStarterBarView.as_view(), name='starter-bar-decline'),
    path('video-link/', VideoLinkView.as_view(), name='video-link'),
    path('public/menu/<uuid:share_token>/', PublicMenuView.as_view(), name='public-menu'),
    path(
        'public/menu/<uuid:share_token>/orders/',
        GuestOrderListView.as_view(), name='public-menu-orders',
    ),
    path(
        'public/menu/<uuid:share_token>/orders/<int:pk>/',
        GuestOrderDetailView.as_view(), name='public-menu-order',
    ),
]
