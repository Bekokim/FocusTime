from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models


class Preferences(models.Model):
    user = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE)
    focus_minutes = models.PositiveSmallIntegerField(
        'Фокус', default=25, validators=[MinValueValidator(1), MaxValueValidator(120)],
    )
    short_break_minutes = models.PositiveSmallIntegerField(
        'Короткий перерыв', default=5, validators=[MinValueValidator(1), MaxValueValidator(60)],
    )
    long_break_minutes = models.PositiveSmallIntegerField(
        'Длинный перерыв', default=15, validators=[MinValueValidator(1), MaxValueValidator(120)],
    )
    daily_goal_minutes = models.PositiveSmallIntegerField(
        'Цель на день', default=120, validators=[MinValueValidator(1), MaxValueValidator(1440)],
    )
    sound = models.BooleanField('Звук по завершении', default=True)

    class Meta:
        verbose_name = 'настройки таймера'
        verbose_name_plural = 'настройки таймера'

    def __str__(self):
        return str(self.user)
