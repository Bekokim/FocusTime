from django.contrib.auth import get_user_model
from django.test import TestCase
from django.urls import reverse


class AccountTests(TestCase):
    def test_registration_starts_session_and_logout_returns_to_guest_mode(self):
        password = 'Purple-birches-95-field'
        response = self.client.post(reverse('register'), {
            'username': 'new-reader',
            'password1': password,
            'password2': password,
        })
        self.assertRedirects(response, reverse('dashboard'))
        user = get_user_model().objects.get(username='new-reader')
        self.assertEqual(self.client.get(reverse('dashboard')).context['app_state']['owner'], str(user.pk))

        self.assertRedirects(self.client.post(reverse('logout')), reverse('dashboard'))
        self.assertEqual(self.client.get(reverse('dashboard')).context['app_state']['owner'], 'guest')
