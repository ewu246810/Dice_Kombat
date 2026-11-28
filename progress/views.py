import json
from json import JSONDecodeError
from pathlib import Path

from django.conf import settings
from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.forms import UserCreationForm
from django.http import FileResponse, JsonResponse
from django.middleware.csrf import get_token
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.http import require_GET, require_http_methods, require_POST

from .models import GameProgress

PROJECT_ROOT = Path(settings.BASE_DIR)
FRONTEND_ASSETS = {
    "styles.css": "text/css; charset=utf-8",
    "app.js": "text/javascript; charset=utf-8",
    "game2d.js": "text/javascript; charset=utf-8",
}


def home(request):
    return FileResponse((PROJECT_ROOT / "index.html").open("rb"), content_type="text/html; charset=utf-8")


def frontend_asset(request, filename):
    if filename not in FRONTEND_ASSETS:
        return JsonResponse({"error": "Asset not found."}, status=404)
    return FileResponse((PROJECT_ROOT / filename).open("rb"), content_type=FRONTEND_ASSETS[filename])


def json_body(request):
    try:
        return json.loads(request.body or b"{}")
    except (JSONDecodeError, UnicodeDecodeError):
        return None


def user_data(user):
    return {"username": user.get_username()}


@require_GET
@ensure_csrf_cookie
def auth_status(request):
    return JsonResponse({
        "authenticated": request.user.is_authenticated,
        "user": user_data(request.user) if request.user.is_authenticated else None,
        "csrfToken": get_token(request),
    })


@require_POST
def sign_up(request):
    data = json_body(request)
    if not isinstance(data, dict):
        return JsonResponse({"error": "Please enter a username and password."}, status=400)
    form = UserCreationForm({
        "username": data.get("username", ""),
        "password1": data.get("password", ""),
        "password2": data.get("confirmPassword", ""),
    })
    if not form.is_valid():
        errors = [message for messages in form.errors.values() for message in messages]
        return JsonResponse({"error": errors[0] if errors else "Please check your details."}, status=400)
    user = form.save()
    login(request, user)
    return JsonResponse({"user": user_data(user), "csrfToken": get_token(request)}, status=201)


@require_POST
def log_in(request):
    data = json_body(request)
    if not isinstance(data, dict):
        return JsonResponse({"error": "Please enter your username and password."}, status=400)
    user = authenticate(request, username=data.get("username", ""), password=data.get("password", ""))
    if user is None:
        return JsonResponse({"error": "That username and password did not match."}, status=400)
    login(request, user)
    return JsonResponse({"user": user_data(user), "csrfToken": get_token(request)})


@require_POST
def log_out(request):
    logout(request)
    return JsonResponse({"ok": True, "csrfToken": get_token(request)})


@require_http_methods(["GET", "PUT"])
def progress(request):
    if not request.user.is_authenticated:
        return JsonResponse({"error": "Log in to access your saved progress."}, status=401)
    if request.method == "GET":
        saved = GameProgress.objects.filter(user=request.user).first()
        return JsonResponse({"progress": saved.data if saved else None})

    if len(request.body) > 1_000_000:
        return JsonResponse({"error": "Save data is too large."}, status=413)
    data = json_body(request)
    if not isinstance(data, dict):
        return JsonResponse({"error": "Save data must be a JSON object."}, status=400)
    allowed = {"diceCoins", "dieLevel", "bestWave", "inventory", "loadout"}
    clean_data = {key: value for key, value in data.items() if key in allowed}
    saved, _ = GameProgress.objects.update_or_create(user=request.user, defaults={"data": clean_data})
    return JsonResponse({"saved": True, "updatedAt": saved.updated_at.isoformat()})
