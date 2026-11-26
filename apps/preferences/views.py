from django.contrib import messages
from django.shortcuts import redirect, render
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_http_methods

from .forms import PreferencesForm
from .models import Preferences


def user_preferences(user):
    if user.is_authenticated:
        return Preferences.objects.filter(user=user).first() or Preferences(user=user)
    return Preferences()


def app_state(user, settings=None):
    settings = settings or user_preferences(user)
    return {
        'owner': str(user.pk) if user.is_authenticated else 'guest',
        'preferences': {field: getattr(settings, field) for field in PreferencesForm.Meta.fields},
    }


@require_http_methods(['GET', 'POST'])
@never_cache
def preferences(request):
    settings = user_preferences(request.user)
    form = PreferencesForm(request.POST if request.method == 'POST' else None, instance=settings)

    if request.method == 'POST' and form.is_valid():
        if request.user.is_authenticated:
            Preferences.objects.update_or_create(user=request.user, defaults=form.cleaned_data)
            messages.success(request, 'Настройки сохранены.')
            return redirect('preferences')
        form.add_error(None, 'Включите JavaScript, чтобы сохранить настройки в браузере.')

    return render(request, 'preferences/settings.html', {
        'app_state': app_state(request.user, settings),
        'form': form,
    })
