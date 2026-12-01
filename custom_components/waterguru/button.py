"""WaterGuru buttons: request a measurement now."""

from __future__ import annotations

from homeassistant.components.button import ButtonEntity
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import WaterGuruConfigEntry
from .api import WaterGuruError
from .entity import WaterGuruPodEntity


async def async_setup_entry(
    hass: HomeAssistant,
    entry: WaterGuruConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    coordinator = entry.runtime_data
    async_add_entities(
        WaterGuruMeasureButton(coordinator, body_id, pod_id)
        for body_id, body in coordinator.data.water_bodies.items()
        for pod_id in body.pods
    )


class WaterGuruMeasureButton(WaterGuruPodEntity, ButtonEntity):
    """Ask the pod to measure at its next check-in (up to ~45 min).

    Each press uses one cassette measurement.
    """

    _attr_name = "Measure now"
    _attr_icon = "mdi:test-tube"

    def __init__(self, coordinator, body_id: str, pod_id: str) -> None:
        super().__init__(coordinator, body_id, pod_id)
        self._attr_unique_id = f"pod_{pod_id}_measure"

    async def async_press(self) -> None:
        try:
            await self.coordinator.client.async_measure(self._pod_id)
        except WaterGuruError as err:
            raise HomeAssistantError(f"WaterGuru measurement request failed: {err}") from err
