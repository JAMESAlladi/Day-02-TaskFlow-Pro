"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/6.1/topics/http/urls/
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
from django.urls import include, path
from accounts.profile_api import ProfileView, PasswordView
from analytics.views import DashboardView
from notifications.views import Inbox

urlpatterns = [
    path("api/auth/password/", PasswordView.as_view()),
    path("api/notifications/", Inbox.as_view()),
    path("api/analytics/dashboard/", DashboardView.as_view(), name="dashboard"),
    path("api/", include("tasks.urls")),
    path("api/", include("projects.urls")),
    path("api/auth/profile/", ProfileView.as_view(), name="profile"),
    path("api/auth/", include("accounts.auth_api")),
    path('admin/', admin.site.urls),
]
