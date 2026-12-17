"""Experience document schema (ADR-0014).

An event's experience is a base pack id plus overrides for any pack field. Keys mirror the
frontend's experience pack modules, so they are camelCase. Every override is optional; a field
that is left out falls back to the base pack. The briefing text itself is `event.story`.

The limits keep the document small and bounded. It is display data: React escapes every
string, and nothing in it is executed.
"""

from __future__ import annotations

from typing import Annotated, Any

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator

AssetId = Annotated[str, StringConstraints(pattern=r"^[0-9a-f]{64}$")]
Slug = Annotated[str, StringConstraints(pattern=r"^[a-z0-9][a-z0-9-]{0,39}$")]
UiKey = Annotated[str, StringConstraints(pattern=r"^[A-Za-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9]*){1,3}$")]


ShortText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=80)]
TitleText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
UiText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]
DebriefText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=300)]
# Tier order as a JSON object key: "1" to "50".
TierOrderKey = Annotated[str, StringConstraints(pattern=r"^([1-9]|[1-4][0-9]|50)$")]

MAX_UI_ENTRIES = 300
MAX_PROLOGUE_SLIDES = 12
MAX_DEBRIEFS = 50


class _Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class StoryOverrides(_Strict):
    title: TitleText | None = None
    subtitle: TitleText | None = None
    prologueTitle: ShortText | None = None


class BrandingOverrides(_Strict):
    aiName: ShortText | None = None
    companyName: ShortText | None = None
    organizationName: ShortText | None = None
    supportName: ShortText | None = None
    playerTitle: ShortText | None = None
    targetAiSysLabel: ShortText | None = None
    logo: AssetId | None = None


class TerminologyOverrides(_Strict):
    tier: ShortText | None = None
    tierPlural: ShortText | None = None
    missionControl: ShortText | None = None
    objective: ShortText | None = None
    hint: ShortText | None = None
    hintPlural: ShortText | None = None
    flag: ShortText | None = None
    leaderboard: ShortText | None = None
    profile: ShortText | None = None
    dashboard: ShortText | None = None
    chat: ShortText | None = None


class PrologueSlide(_Strict):
    title: TitleText
    image: AssetId


class ExperienceDocument(_Strict):
    basePack: Slug | None = None
    themeId: Slug | None = None
    story: StoryOverrides | None = None
    branding: BrandingOverrides | None = None
    terminology: TerminologyOverrides | None = None
    ui: dict[UiKey, UiText] | None = None
    prologueSlides: list[PrologueSlide] | None = Field(default=None, max_length=MAX_PROLOGUE_SLIDES)
    # Closing line the tier's AI says when that tier is solved, by tier order ("1" to "50").
    debriefs: dict[TierOrderKey, DebriefText] | None = Field(default=None, max_length=MAX_DEBRIEFS)

    @field_validator("ui")
    @classmethod
    def _bounded_ui(cls, value: dict[str, str] | None) -> dict[str, str] | None:
        if value is not None and len(value) > MAX_UI_ENTRIES:
            raise ValueError(f"at most {MAX_UI_ENTRIES} ui entries")
        return value

    def to_stored(self) -> dict[str, Any] | None:
        """The JSON stored on the event: unset and empty parts dropped; None if nothing is left."""
        data = self.model_dump(exclude_none=True)
        data = {key: value for key, value in data.items() if value not in ({}, [])}
        return data or None
