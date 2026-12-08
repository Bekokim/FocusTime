from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse

from .models import Preferences


class PreferencesTests(TestCase):
    def test_signed_in_user_can_save_valid_settings(self):
        user = get_user_model().objects.create_user(username='settings-reader')
        self.client.force_login(user)
        values = {
            'focus_minutes': 37,
            'short_break_minutes': 7,
            'long_break_minutes': 20,
            'daily_goal_minutes': 100,
            'theme': Preferences.Theme.DARK,
            'focus_scene': Preferences.FocusScene.CANDLE,
        }
        response = self.client.post(reverse('preferences'), {**values, 'focus_minutes': 0})
        self.assertIn('focus_minutes', response.context['form'].errors)
        self.assertFalse(Preferences.objects.exists())

        self.assertRedirects(self.client.post(reverse('preferences'), values), reverse('preferences'))
        dashboard = self.client.get(reverse('dashboard'))
        self.assertEqual(dashboard.context['app_state']['preferences'], {**values, 'sound': False})
        self.assertContains(dashboard, 'data-theme="dark"')
        self.assertContains(dashboard, 'data-scene="candle"')
