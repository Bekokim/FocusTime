from django.test import TestCase

# Create your tests here.
from uuid import uuid4

from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from django.urls import reverse
from django.utils import timezone

from .models import FocusSession


class FocusSessionTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(username='focus-reader')
        self.other = get_user_model().objects.create_user(username='another-reader')
        self.endpoint = reverse('complete-session')
        self.session = {
            'owner': str(self.user.pk),
            'id': str(uuid4()),
            'task': 'Дочитать главу',
            'minutes': 25,
            'finished_at': timezone.now().isoformat(),
        }

    def test_completed_session_is_saved_once_and_visible_only_to_owner(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        dashboard = client.get(reverse('dashboard'))
        self.assertEqual(dashboard.context['app_state']['sessions'], [])
        self.assertEqual(client.post(self.endpoint, self.session, content_type='application/json').status_code, 403)

        headers = {'X-CSRFToken': client.cookies['csrftoken'].value}
        first = client.post(self.endpoint, self.session, content_type='application/json', headers=headers)
        retry = client.post(self.endpoint, self.session, content_type='application/json', headers=headers)
        self.assertEqual((first.status_code, retry.status_code), (201, 200))
        self.assertEqual(FocusSession.objects.count(), 1)
        self.assertEqual(client.get(reverse('history')).context['app_state']['sessions'], [first.json()])

        self.client.force_login(self.other)
        self.assertEqual(self.client.get(reverse('history')).context['app_state']['sessions'], [])
        response = self.client.post(self.endpoint, self.session, content_type='application/json')
        self.assertEqual(response.status_code, 409)

    def test_completion_rejects_guest_or_invalid_duration(self):
        response = self.client.post(self.endpoint, self.session, content_type='application/json')
        self.assertEqual(response.status_code, 401)
        self.client.force_login(self.user)
        for minutes in (0, 121, True):
            response = self.client.post(
                self.endpoint, {**self.session, 'minutes': minutes}, content_type='application/json',
            )
            self.assertEqual(response.status_code, 400)
        self.assertFalse(FocusSession.objects.exists())
