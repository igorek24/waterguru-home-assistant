"""WaterGuru sensors: water chemistry, cassette, battery, signal."""

from __future__ import annotations

from homeassistant.components.sensor import (
    SensorDeviceClass,
    SensorEntity,
    SensorStateClass,
)
from homeassistant.const import (
    PERCENTAGE,
    SIGNAL_STRENGTH_DECIBELS_MILLIWATT,
    UnitOfElectricPotential,
    UnitOfTemperature,
    UnitOfVolumeFlowRate,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_platform import AddEntitiesCallback

from . import WaterGuruConfigEntry
from .const import CONF_TEMPERATURE_UNIT, TEMP_AUTO, TEMP_C, TEMP_F
from .entity import WaterGuruPodEntity, WaterGuruWaterBodyEntity

# Pool water is never 45 °C, so a reading that high has to be Fahrenheit.
FAHRENHEIT_THRESHOLD = 45

MEASUREMENT_ICONS = {
    "free_chlorine": "mdi:test-tube",
    "ph": "mdi:ph",
    "skimmer_flow": "mdi:waves-arrow-right",
    "total_alkalinity": "mdi:beaker-outline",
    "calcium_hardness": "mdi:water-opacity",
    "cyanuric_acid": "mdi:shield-sun-outline",
    "salt": "mdi:shaker-outline",
    "th": "mdi:water-opacity",
    "total_hardness": "mdi:water-opacity",
}

FLOW_UNITS = {"gpm": UnitOfVolumeFlowRate.GALLONS_PER_MINUTE}


async def async_setup_entry(
    hass: HomeAssistant,
    entry: WaterGuruConfigEntry,
    async_add_entities: AddEntitiesCallback,
) -> None:
    coordinator = entry.runtime_data
    known: set[str] = set()

    def _async_add_new() -> None:
        entities: list[SensorEntity] = []

        def add(entity: SensorEntity) -> None:
            unique_id = entity.unique_id
            if unique_id is None or unique_id in known:
                return
            known.add(unique_id)
            entities.append(entity)

        for body_id, body in coordinator.data.water_bodies.items():
            add(WaterGuruTemperatureSensor(coordinator, body_id, entry))
            add(
                WaterGuruFixedUnitTemperatureSensor(
                    coordinator, body_id, entry, UnitOfTemperature.FAHRENHEIT
                )
            )
            add(
                WaterGuruFixedUnitTemperatureSensor(
                    coordinator, body_id, entry, UnitOfTemperature.CELSIUS
                )
            )
            add(WaterGuruLastMeasureSensor(coordinator, body_id))
            add(WaterGuruStatusSensor(coordinator, body_id))
            for key in body.measurements:
                add(WaterGuruMeasurementSensor(coordinator, body_id, key))
            for pod_id, pod in body.pods.items():
                for key in pod.refillables:
                    add(WaterGuruRefillableSensor(coordinator, body_id, pod_id, key))
                add(WaterGuruRssiSensor(coordinator, body_id, pod_id))
                add(WaterGuruLastConnectionSensor(coordinator, body_id, pod_id))

        if entities:
            async_add_entities(entities)

    _async_add_new()
    entry.async_on_unload(coordinator.async_add_listener(_async_add_new))


class WaterGuruMeasurementSensor(WaterGuruWaterBodyEntity, SensorEntity):
    """A water chemistry reading (free chlorine, pH, flow, ...)."""

    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, coordinator, body_id: str, key: str) -> None:
        super().__init__(coordinator, body_id)
        self._key = key
        self._attr_unique_id = f"{body_id}_{key}"
        measurement = self._measurement
        self._attr_name = measurement.title if measurement else key.replace("_", " ")
        self._attr_icon = MEASUREMENT_ICONS.get(key)
        if key == "ph":
            self._attr_device_class = SensorDeviceClass.PH
        unit = measurement.unit if measurement else None
        if unit:
            self._attr_native_unit_of_measurement = FLOW_UNITS.get(unit, unit)
        self._attr_suggested_display_precision = 0 if key == "skimmer_flow" else 1

    @property
    def _measurement(self):
        body = self.body
        return body.measurements.get(self._key) if body else None

    @property
    def available(self) -> bool:
        return super().available and self._measurement is not None

    @property
    def native_value(self) -> float | None:
        measurement = self._measurement
        return measurement.value if measurement else None

    @property
    def extra_state_attributes(self) -> dict:
        measurement = self._measurement
        if not measurement:
            return {}
        attrs = {
            "status": measurement.status,
            "target": measurement.target,
        }
        if measurement.alert:
            attrs["alert"] = measurement.alert
        if measurement.advice:
            attrs["advice"] = measurement.advice
        if measurement.ranges:
            attrs["good_min"] = measurement.ranges.get("GREEN_MIN")
            attrs["good_max"] = measurement.ranges.get("GREEN_MAX")
        return attrs


def _to_fahrenheit(value: float, source_unit: str) -> float:
    return value if source_unit == UnitOfTemperature.FAHRENHEIT else value * 9 / 5 + 32


def _to_celsius(value: float, source_unit: str) -> float:
    return value if source_unit == UnitOfTemperature.CELSIUS else (value - 32) * 5 / 9


class WaterGuruTemperatureSensor(WaterGuruWaterBodyEntity, SensorEntity):
    """Water temperature, in whatever unit the account reports.

    Home Assistant converts this to the unit you have configured for the
    entity (or the system default). The dedicated Fahrenheit/Celsius
    sensors below always show their own unit regardless of that setting.
    """

    _attr_name = "Water temperature"
    _attr_device_class = SensorDeviceClass.TEMPERATURE
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_suggested_display_precision = 1

    def __init__(self, coordinator, body_id: str, entry) -> None:
        super().__init__(coordinator, body_id)
        self._attr_unique_id = f"{body_id}_water_temp"
        self._configured_unit = entry.options.get(CONF_TEMPERATURE_UNIT, TEMP_AUTO)
        # default the display unit to whatever the pod reports, so a
        # Fahrenheit account is not shown Celsius on a metric system
        self._attr_suggested_unit_of_measurement = self._source_unit()

    def _source_unit(self) -> str:
        """The unit the WaterGuru API is sending."""
        if self._configured_unit == TEMP_C:
            return UnitOfTemperature.CELSIUS
        if self._configured_unit == TEMP_F:
            return UnitOfTemperature.FAHRENHEIT
        body = self.body
        value = body.water_temp if body else None
        if value is not None and value >= FAHRENHEIT_THRESHOLD:
            return UnitOfTemperature.FAHRENHEIT
        return UnitOfTemperature.CELSIUS

    @property
    def native_value(self) -> float | None:
        body = self.body
        return body.water_temp if body else None

    @property
    def native_unit_of_measurement(self) -> str:
        return self._source_unit()

    @property
    def extra_state_attributes(self) -> dict:
        value = self.native_value
        if value is None:
            return {}
        unit = self._source_unit()
        return {
            "fahrenheit": round(_to_fahrenheit(value, unit), 1),
            "celsius": round(_to_celsius(value, unit), 1),
            "reported_unit": unit,
        }


class WaterGuruFixedUnitTemperatureSensor(WaterGuruWaterBodyEntity, SensorEntity):
    """Water temperature pinned to one unit, whatever HA is set to.

    Deliberately has no temperature device class: that stops Home
    Assistant converting it, so `..._fahrenheit` always reads Fahrenheit
    and `..._celsius` always reads Celsius.
    """

    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_suggested_display_precision = 1
    _attr_icon = "mdi:pool-thermometer"

    def __init__(self, coordinator, body_id: str, entry, unit: str) -> None:
        super().__init__(coordinator, body_id)
        self._unit = unit
        self._configured_unit = entry.options.get(CONF_TEMPERATURE_UNIT, TEMP_AUTO)
        suffix = "fahrenheit" if unit == UnitOfTemperature.FAHRENHEIT else "celsius"
        self._attr_unique_id = f"{body_id}_water_temp_{suffix}"
        self._attr_name = f"Water temperature ({unit})"
        self._attr_native_unit_of_measurement = unit

    def _source_unit(self) -> str:
        if self._configured_unit == TEMP_C:
            return UnitOfTemperature.CELSIUS
        if self._configured_unit == TEMP_F:
            return UnitOfTemperature.FAHRENHEIT
        body = self.body
        value = body.water_temp if body else None
        if value is not None and value >= FAHRENHEIT_THRESHOLD:
            return UnitOfTemperature.FAHRENHEIT
        return UnitOfTemperature.CELSIUS

    @property
    def native_value(self) -> float | None:
        body = self.body
        value = body.water_temp if body else None
        if value is None:
            return None
        source = self._source_unit()
        converted = (
            _to_fahrenheit(value, source)
            if self._unit == UnitOfTemperature.FAHRENHEIT
            else _to_celsius(value, source)
        )
        return round(converted, 1)


class WaterGuruStatusSensor(WaterGuruWaterBodyEntity, SensorEntity):
    _attr_name = "Status"
    _attr_icon = "mdi:pool"
    _attr_device_class = SensorDeviceClass.ENUM
    _attr_options = ["GREEN", "YELLOW", "ORANGE", "RED", "BLUE"]

    def __init__(self, coordinator, body_id: str) -> None:
        super().__init__(coordinator, body_id)
        self._attr_unique_id = f"{body_id}_status"

    @property
    def native_value(self) -> str | None:
        body = self.body
        if not body or not body.status:
            return None
        status = body.status.upper()
        return status if status in self._attr_options else None

    @property
    def extra_state_attributes(self) -> dict:
        body = self.body
        if not body:
            return {}
        return {
            "alerts": body.alerts,
            "advice": body.advice,
            "size_gallons": body.size_gallons,
            "last_measurement": body.last_measure_human,
        }


class WaterGuruLastMeasureSensor(WaterGuruWaterBodyEntity, SensorEntity):
    _attr_name = "Last measurement"
    _attr_device_class = SensorDeviceClass.TIMESTAMP
    _attr_icon = "mdi:clock-check-outline"

    def __init__(self, coordinator, body_id: str) -> None:
        super().__init__(coordinator, body_id)
        self._attr_unique_id = f"{body_id}_last_measurement"

    @property
    def native_value(self):
        body = self.body
        return body.last_measure_time if body else None


class WaterGuruRefillableSensor(WaterGuruPodEntity, SensorEntity):
    """Cassette or battery level."""

    _attr_native_unit_of_measurement = PERCENTAGE
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_suggested_display_precision = 0

    def __init__(self, coordinator, body_id: str, pod_id: str, key: str) -> None:
        super().__init__(coordinator, body_id, pod_id)
        self._key = key
        self._attr_unique_id = f"pod_{pod_id}_{key}"
        self._attr_name = "Cassette" if key == "cassette" else "Battery"
        if key == "battery":
            self._attr_device_class = SensorDeviceClass.BATTERY
        else:
            self._attr_icon = "mdi:cassette"

    @property
    def _refillable(self):
        pod = self.pod
        return pod.refillables.get(self._key) if pod else None

    @property
    def available(self) -> bool:
        return super().available and self._refillable is not None

    @property
    def native_value(self) -> float | None:
        refillable = self._refillable
        return refillable.pct_left if refillable else None

    @property
    def extra_state_attributes(self) -> dict:
        refillable = self._refillable
        if not refillable:
            return {}
        attrs = {
            "status": refillable.status,
            "time_left": refillable.time_left_text,
            "urgent": refillable.urgent,
        }
        if refillable.unit == "pad":
            attrs["measurements_left"] = refillable.amount_left
            attrs["measurements_total"] = refillable.max_amount
        elif refillable.unit == "volt":
            attrs["voltage"] = refillable.amount_left
            attrs["voltage_full"] = refillable.max_amount
        return attrs


class WaterGuruRssiSensor(WaterGuruPodEntity, SensorEntity):
    _attr_name = "Wi-Fi signal"
    _attr_device_class = SensorDeviceClass.SIGNAL_STRENGTH
    _attr_native_unit_of_measurement = SIGNAL_STRENGTH_DECIBELS_MILLIWATT
    _attr_state_class = SensorStateClass.MEASUREMENT
    _attr_entity_registry_enabled_default = False

    def __init__(self, coordinator, body_id: str, pod_id: str) -> None:
        super().__init__(coordinator, body_id, pod_id)
        self._attr_unique_id = f"pod_{pod_id}_rssi"

    @property
    def native_value(self) -> int | None:
        pod = self.pod
        return pod.rssi if pod else None

    @property
    def extra_state_attributes(self) -> dict:
        pod = self.pod
        return {"quality": pod.rssi_desc} if pod else {}


class WaterGuruLastConnectionSensor(WaterGuruPodEntity, SensorEntity):
    _attr_name = "Last connection"
    _attr_device_class = SensorDeviceClass.TIMESTAMP
    _attr_icon = "mdi:wifi-check"
    _attr_entity_registry_enabled_default = False

    def __init__(self, coordinator, body_id: str, pod_id: str) -> None:
        super().__init__(coordinator, body_id, pod_id)
        self._attr_unique_id = f"pod_{pod_id}_last_connection"

    @property
    def native_value(self):
        pod = self.pod
        return pod.last_connection if pod else None
