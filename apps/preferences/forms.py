from django.forms import ModelForm, NumberInput

from .models import Preferences


class PreferencesForm(ModelForm):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        for field in self.fields.values():
            if isinstance(field.widget, NumberInput):
                field.widget.attrs['min'] = 1

    class Meta:
        model = Preferences
        fields = (
            'focus_minutes', 'short_break_minutes', 'long_break_minutes',
            'daily_goal_minutes', 'sound', 'theme', 'focus_scene',
        )
        widgets = {
            'focus_minutes': NumberInput(attrs={'max': 120}),
            'short_break_minutes': NumberInput(attrs={'max': 60}),
            'long_break_minutes': NumberInput(attrs={'max': 120}),
            'daily_goal_minutes': NumberInput(attrs={'max': 1440}),
        }
