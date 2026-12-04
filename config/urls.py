"""config URL Configuration

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/4.1/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path
from django.contrib.auth import views as auth_views
from inventory.api_views import (
    CategoryListAPIView,
    DepartmentListAPIView,
    StockMovementListAPIView,
    SupplierListAPIView,
    api_root,
    create_item,
    create_purchase_order_request,
    dashboard_data,
    generated_reports,
    review_purchase_order_request,
)
from inventory import views

urlpatterns = [
    path('admin/', admin.site.urls),
    path('api/', api_root, name='api_root'),
    path('api/dashboard/', dashboard_data, name='api_dashboard'),
    path('api/inventory/', create_item, name='api_inventory'),
    path('api/items/', create_item, name='api_create_item'),
    path('api/categories/', CategoryListAPIView.as_view(), name='api_categories'),
    path('api/departments/', DepartmentListAPIView.as_view(), name='api_departments'),
    path('api/suppliers/', SupplierListAPIView.as_view(), name='api_suppliers'),
    path(
        'api/stock-movements/',
        StockMovementListAPIView.as_view(),
        name='api_stock_movements',
    ),
    path('api/order-requests/', create_purchase_order_request, name='api_create_order_request'),
    path('api/reports/', generated_reports, name='api_reports'),
    path('api/order-requests/<int:order_id>/review/', review_purchase_order_request, name='api_review_order_request'),
    path('', views.dashboard, name='dashboard'),
    path(
        'login/',
        auth_views.LoginView.as_view(
            template_name='login.html',
            redirect_authenticated_user=True,
        ),
        name='login',
    ),
    path('register/', views.register, name='register'),
    path('logout/', auth_views.LogoutView.as_view(), name='logout'),
    path('items/add/', views.add_item, name='add_item'),
    path('items/', views.view_items, name='view_items'),
    path('items/<int:item_id>/view/', views.item_detail, name='item_detail'),
    path('items/<int:item_id>/delete/', views.delete_item, name='delete_item'),
    path('stock/in/', views.stock_in, name='stock_in'),
    path('stock/out/', views.stock_out, name='stock_out'),
    path('categories/', views.categories, name='categories'),
    path('suppliers/', views.suppliers, name='suppliers'),
    path('departments/', views.departments, name='departments'),
    path('reports/', views.reports, name='reports'),
    path('order-requests/', views.order_requests, name='order_requests'),
]
