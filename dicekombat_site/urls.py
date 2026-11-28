from django.urls import path

from progress import views

urlpatterns = [
    path("", views.home, name="home"),
    path("styles.css", views.frontend_asset, {"filename": "styles.css"}, name="styles"),
    path("app.js", views.frontend_asset, {"filename": "app.js"}, name="app-js"),
    path("game2d.js", views.frontend_asset, {"filename": "game2d.js"}, name="game-js"),
    path("api/auth/status/", views.auth_status, name="auth-status"),
    path("api/auth/signup/", views.sign_up, name="sign-up"),
    path("api/auth/login/", views.log_in, name="log-in"),
    path("api/auth/logout/", views.log_out, name="log-out"),
    path("api/progress/", views.progress, name="progress"),
]
