"""FOCUS 1.0 mapping specifications and pluggable provider adapter registry."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal, Protocol

import pyarrow as pa

FOCUS_VERSION = "1.0"

MappingStatus = Literal["mapped", "partial", "unresolved", "extension"]


@dataclass(frozen=True)
class FieldMapping:
    """Documents a single source-to-FOCUS 1.0 column mapping decision."""

    focus_column: str
    source_column: str
    arrow_type: pa.DataType
    status: MappingStatus
    required_in_focus: bool
    transformation: str
    notes: str


# Canonical FOCUS 1.0 schema emitted by FinOpsFlow Step 4 (plus x_ audit extensions).
FOCUS_DECIMAL_TYPE = pa.decimal128(18, 6)
FOCUS_TIMESTAMP_TYPE = pa.timestamp("us", tz="UTC")

AZURE_CHARGE_CATEGORY_MAP: dict[str, str] = {
    "Usage": "Usage",
    "Purchase": "Purchase",
    "Tax": "Tax",
    "Adjustment": "Adjustment",
}

AZURE_EFFECTIVE_COST_ELIGIBLE_MODELS: frozenset[str] = frozenset({"OnDemand", "Spot"})

AZURE_FOCUS_MAPPINGS: tuple[FieldMapping, ...] = (
    FieldMapping(
        focus_column="ProviderName",
        source_column="PublisherType (constant)",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=True,
        transformation="Standardize to 'Microsoft' when PublisherType == 'Azure'.",
        notes="Confirmed all 135,253 rows have PublisherType = 'Azure'.",
    ),
    FieldMapping(
        focus_column="BillingAccountId",
        source_column="BillingAccountId",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=True,
        transformation="Preserve trimmed string identifier.",
        notes="Single billing account observed: '8611537' (0 nulls).",
    ),
    FieldMapping(
        focus_column="BillingAccountName",
        source_column="BillingAccountName",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=True,
        transformation="Preserve string display name.",
        notes="Single value observed: 'Trey Research Demo (DO NOT USE)' (0 nulls).",
    ),
    FieldMapping(
        focus_column="BillingCurrency",
        source_column="BillingCurrencyCode",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=True,
        transformation="Uppercase ISO 4217 currency code.",
        notes="All 135,253 rows are 'USD' (0 nulls).",
    ),
    FieldMapping(
        focus_column="BillingPeriodStart",
        source_column="BillingPeriodStartDate",
        arrow_type=FOCUS_TIMESTAMP_TYPE,
        status="mapped",
        required_in_focus=True,
        transformation="Parse MM/DD/YYYY as UTC midnight timestamp.",
        notes="All rows parse cleanly to 2024-06-01T00:00:00Z.",
    ),
    FieldMapping(
        focus_column="BillingPeriodEnd",
        source_column="BillingPeriodEndDate",
        arrow_type=FOCUS_TIMESTAMP_TYPE,
        status="mapped",
        required_in_focus=True,
        transformation="Parse MM/DD/YYYY as UTC midnight and add 1 day for FOCUS exclusive boundary.",
        notes="Azure's inclusive 2024-06-30 becomes exclusive 2024-07-01T00:00:00Z.",
    ),
    FieldMapping(
        focus_column="ChargePeriodStart",
        source_column="Date",
        arrow_type=FOCUS_TIMESTAMP_TYPE,
        status="mapped",
        required_in_focus=True,
        transformation="Parse MM/DD/YYYY as UTC midnight timestamp.",
        notes="Verified US MM/DD/YYYY format (0 invalid vs 49,527 invalid under DD/MM/YYYY).",
    ),
    FieldMapping(
        focus_column="ChargeCategory",
        source_column="ChargeType",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=True,
        transformation="Map Azure ChargeType via AZURE_CHARGE_CATEGORY_MAP.",
        notes="Observed: 'Usage' (135,252) and 'Purchase' (1).",
    ),
    FieldMapping(
        focus_column="ChargeClass",
        source_column="(none)",
        arrow_type=pa.string(),
        status="unresolved",
        required_in_focus=False,
        transformation="Leave NULL (no correction/adjustment indicator in source).",
        notes="Not fabricated; Azure EA Actual export does not expose ChargeClass directly.",
    ),
    FieldMapping(
        focus_column="BilledCost",
        source_column="CostInBillingCurrency",
        arrow_type=FOCUS_DECIMAL_TYPE,
        status="mapped",
        required_in_focus=True,
        transformation="Parse string cost to DECIMAL(18, 6).",
        notes="Exact actual billed cost; total reconciles to 35,445.8590 USD.",
    ),
    FieldMapping(
        focus_column="EffectiveCost",
        source_column="CostInBillingCurrency (conditional)",
        arrow_type=FOCUS_DECIMAL_TYPE,
        status="partial",
        required_in_focus=True,
        transformation="Copy CostInBillingCurrency ONLY for OnDemand/Spot Usage rows; set NULL for Reservation/SavingsPlan rows.",
        notes="EA-Cost-Actual.csv lacks amortized cost for 684 commitment rows (617 Reservation Usage, 66 SavingsPlan Usage, 1 Reservation Purchase).",
    ),
    FieldMapping(
        focus_column="UsageQuantity",
        source_column="Quantity",
        arrow_type=FOCUS_DECIMAL_TYPE,
        status="mapped",
        required_in_focus=False,
        transformation="Parse string quantity to DECIMAL(18, 6).",
        notes="Negative values (41,172 rows) reflect Azure credits/adjustments and are preserved.",
    ),
    FieldMapping(
        focus_column="ServiceName",
        source_column="MeterCategory",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=True,
        transformation="Preserve MeterCategory display name.",
        notes="34 distinct categories; preferred over inconsistently cased ConsumedService.",
    ),
    FieldMapping(
        focus_column="ServiceCategory",
        source_column="ServiceFamily (excluded)",
        arrow_type=pa.string(),
        status="unresolved",
        required_in_focus=True,
        transformation="Leave NULL.",
        notes="All 135,253 rows in this export contain ServiceFamily='Compute' regardless of actual service; mapping would misclassify Storage/SQL/Defender.",
    ),
    FieldMapping(
        focus_column="ResourceId",
        source_column="ResourceId",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=False,
        transformation="Preserve string identifier.",
        notes="0 nulls observed.",
    ),
    FieldMapping(
        focus_column="ResourceName",
        source_column="ResourceName",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=False,
        transformation="Preserve string name (NULL allowed).",
        notes="248 nulls preserved without fabrication.",
    ),
    FieldMapping(
        focus_column="RegionName",
        source_column="ResourceLocation",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=False,
        transformation="Preserve raw Azure ResourceLocation.",
        notes="Includes mixed casing (e.g. 'EastUS', 'eastasia') and 'All Regions'.",
    ),
    FieldMapping(
        focus_column="SubAccountId",
        source_column="SubscriptionId",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=True,
        transformation="Preserve string identifier.",
        notes="12 distinct subscriptions (0 nulls).",
    ),
    FieldMapping(
        focus_column="SubAccountName",
        source_column="SubscriptionName",
        arrow_type=pa.string(),
        status="mapped",
        required_in_focus=True,
        transformation="Preserve string display name.",
        notes="12 distinct subscriptions (0 nulls).",
    ),
    FieldMapping(
        focus_column="x_AzurePricingModel",
        source_column="PricingModel",
        arrow_type=pa.string(),
        status="extension",
        required_in_focus=False,
        transformation="Preserve raw Azure PricingModel for auditability.",
        notes="Extension column prefixed with x_ per FOCUS convention.",
    ),
    FieldMapping(
        focus_column="x_AzureServiceFamilyRaw",
        source_column="ServiceFamily",
        arrow_type=pa.string(),
        status="extension",
        required_in_focus=False,
        transformation="Preserve raw Azure ServiceFamily for auditability.",
        notes="Retained to document why ServiceCategory is left NULL.",
    ),
    FieldMapping(
        focus_column="x_EffectiveCostStatus",
        source_column="(derived)",
        arrow_type=pa.string(),
        status="extension",
        required_in_focus=False,
        transformation="'derived_ondemand_or_spot_usage' vs 'unresolved_commitment_actual_export'.",
        notes="Flags rows where EffectiveCost cannot be derived from an ActualCost export.",
    ),
    FieldMapping(
        focus_column="x_BillingDateRaw",
        source_column="Date",
        arrow_type=pa.string(),
        status="extension",
        required_in_focus=False,
        transformation="Preserve raw MM/DD/YYYY string.",
        notes="Retained for audit traceability.",
    ),
)

UNSUPPORTED_AZURE_REQUIRED_COLUMNS: tuple[dict[str, str], ...] = (
    {
        "focus_column": "EffectiveCost",
        "reason": "EA-Cost-Actual.csv reports $0 on Reservation/SavingsPlan usage rows (683) and upfront cost on Purchase (1); amortized export is required.",
    },
    {
        "focus_column": "ServiceCategory",
        "reason": "Raw ServiceFamily is uniformly 'Compute' across all 135,253 rows including Storage, SQL Database, and Defender.",
    },
    {
        "focus_column": "ChargeClass",
        "reason": "No Azure correction/adjustment classification column exists in this export.",
    },
)

FOCUS_ARROW_SCHEMA = pa.schema(
    [(m.focus_column, m.arrow_type) for m in AZURE_FOCUS_MAPPINGS]
)


class ProviderNormalizationAdapter(Protocol):
    """Contract for provider-specific FOCUS 1.0 normalization adapters.

    Allows a future AWS CUR adapter to be registered without changing the core
    normalizer or validator interfaces.
    """

    provider_key: str

    def get_mappings(self) -> tuple[FieldMapping, ...]:
        """Return documented field mappings for this provider."""
        ...

    def get_required_source_columns(self) -> tuple[str, ...]:
        """Return raw Parquet columns required to run normalization."""
        ...


class AzureFocusAdapter:
    """FOCUS 1.0 mapping adapter for Azure EA Actual Cost exports."""

    provider_key = "azure"

    def get_mappings(self) -> tuple[FieldMapping, ...]:
        return AZURE_FOCUS_MAPPINGS

    def get_required_source_columns(self) -> tuple[str, ...]:
        return (
            "PublisherType",
            "BillingAccountId",
            "BillingAccountName",
            "BillingCurrencyCode",
            "BillingPeriodStartDate",
            "BillingPeriodEndDate",
            "Date",
            "ChargeType",
            "PricingModel",
            "CostInBillingCurrency",
            "Quantity",
            "MeterCategory",
            "ServiceFamily",
            "ResourceId",
            "ResourceName",
            "ResourceLocation",
            "SubscriptionId",
            "SubscriptionName",
        )


ADAPTER_REGISTRY: dict[str, ProviderNormalizationAdapter] = {
    "azure": AzureFocusAdapter(),
    # Future: "aws": AwsCurFocusAdapter() once a real AWS CUR dataset is available.
}


def get_adapter(provider: str) -> ProviderNormalizationAdapter:
    """Fetch a registered normalization adapter for ``provider``."""
    key = provider.lower()
    if key not in ADAPTER_REGISTRY:
        available = ", ".join(sorted(ADAPTER_REGISTRY))
        raise ValueError(
            f"No FOCUS adapter registered for provider '{provider}'. Available: {available}"
        )
    return ADAPTER_REGISTRY[key]
