from django.conf import settings
from django.db import models


class FocusSession(models.Model):
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    timer_id = models.UUIDField()
    task = models.CharField(max_length=120, blank=True)
    minutes = models.PositiveSmallIntegerField()
    finished_at = models.DateTimeField()

    class Meta:
        ordering = ('-finished_at', '-pk')
        constraints = [
            models.UniqueConstraint(fields=('user', 'timer_id'), name='unique_timer_per_user'),
        ]
        indexes = [
            models.Index(fields=('user', '-finished_at'), name='focus_user_finished_idx'),
        ]
        verbose_name = 'сессия фокуса'
        verbose_name_plural = 'сессии фокуса'

    def as_record(self):
        return {
            'id': str(self.timer_id),
            'task': self.task,
            'minutes': self.minutes,
            'finished_at': self.finished_at.isoformat(),
        }
