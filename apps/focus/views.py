import json
from datetime import timedelta
from uuid import UUID

from django.core.paginator import Paginator
from django.http import JsonResponse
from django.shortcuts import render
from django.utils import timezone
from django.utils.dateparse import parse_datetime
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET, require_POST

from apps.preferences.views import app_state

from .models import FocusSession


@require_GET
@never_cache
def dashboard(request):
    state = app_state(request.user)
    if request.user.is_authenticated:
        sessions = FocusSession.objects.filter(user=request.user)
        recent = sessions.filter(finished_at__gte=timezone.now() - timedelta(days=8))
        records = {session.timer_id: session.as_record() for session in sessions[:5]}
        records.update((session.timer_id, session.as_record()) for session in recent)
        state['sessions'] = list(records.values())
    return render(request, 'focus/dashboard.html', {'app_state': state})


@require_GET
@never_cache
def history(request):
    state = app_state(request.user)
    page = None
    if request.user.is_authenticated:
        sessions = FocusSession.objects.filter(user=request.user)
        page = Paginator(sessions, 25).get_page(request.GET.get('page'))
        state['sessions'] = [session.as_record() for session in page]
        state['history_page'] = page.number
    return render(request, 'focus/history.html', {'app_state': state, 'page': page})


@require_POST
def complete_session(request):
    if not request.user.is_authenticated:
        return JsonResponse({'error': 'Требуется вход в аккаунт.'}, status=401)

    try:
        data = json.loads(request.body)
        owner = data['owner']
        timer_id = UUID(data['id'])
        task = data['task']
        minutes = data['minutes']
        finished_at = parse_datetime(data['finished_at'])
    except (ValueError, TypeError, KeyError, AttributeError, OverflowError):
        return JsonResponse({'error': 'Некорректные данные сессии.'}, status=400)

    if owner != str(request.user.pk):
        return JsonResponse({'error': 'Откройте страницу снова после смены аккаунта.'}, status=409)

    if (
        type(minutes) is not int or not 1 <= minutes <= 120
        or not isinstance(task, str) or len(task) > 120
        or not finished_at or timezone.is_naive(finished_at)
        or finished_at > timezone.now() + timedelta(minutes=2)
    ):
        return JsonResponse({'error': 'Некорректные данные сессии.'}, status=400)

    session, created = FocusSession.objects.get_or_create(
        user=request.user,
        timer_id=timer_id,
        defaults={'task': task.strip(), 'minutes': minutes, 'finished_at': finished_at},
    )
    return JsonResponse(session.as_record(), status=201 if created else 200)
