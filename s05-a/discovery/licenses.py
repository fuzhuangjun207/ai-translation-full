"""GitHub / open-dataset license checker (pure decision logic).

Rules:
- No license / unclear license = all rights reserved by default:
  no download, no redistribution, no AI training.
- NC licenses: no commercial use.
- A code/data license never substitutes speaker personal-information
  consent; that is checked separately in the authorization gate.
- License evidence must be actual file bytes re-hashed (registry layer);
  a bare claimed hash is never sufficient.
This module only classifies; it downloads nothing.
"""
LICENSE_RULES = {
 # license: (commercial, redistribution, ai_training, attribution_required)
 "MIT": (True, True, True, True),
 "Apache-2.0": (True, True, True, True),
 "BSD-3-Clause": (True, True, True, True),
 "CC0-1.0": (True, True, True, False),
 "CC-BY-4.0": (True, True, True, True),
 "CC-BY-SA-4.0": (True, True, True, True),   # share-alike condition
 "CC-BY-NC-4.0": (False, True, True, True),  # NC: no commercial use
 "CC-BY-NC-SA-4.0": (False, True, True, True),
 "CC-BY-ND-4.0": (True, True, False, True),  # ND: no derivatives/training use
 "CC-BY-NC-ND-4.0": (False, True, False, True),
 "GPL-3.0": (True, True, True, True),        # copyleft condition
 "none": (False, False, False, False),
 "unknown": (False, False, False, False),
 "custom": (False, False, False, False),     # until human legal review
}
ALIASES = {"cc0":"CC0-1.0","cc-by":"CC-BY-4.0","cc-by-sa":"CC-BY-SA-4.0",
 "cc-by-nc":"CC-BY-NC-4.0","cc-by-nc-sa":"CC-BY-NC-SA-4.0",
 "cc-by-nd":"CC-BY-ND-4.0","cc-by-nc-nd":"CC-BY-NC-ND-4.0",
 "apache":"Apache-2.0","apache2":"Apache-2.0","mit":"MIT",
 "no-license":"none","no_license":"none","unlicensed":"none","":"unknown"}

def normalize_license(name):
    if name is None:
        return "unknown"
    key = str(name).strip()
    if key in LICENSE_RULES:
        return key
    return ALIASES.get(key.lower(), "custom" if key else "unknown")

def evaluate_license(name, intended_use="ai_training"):
    lic = normalize_license(name)
    commercial, redistribution, training, attribution = LICENSE_RULES[lic]
    conditions = []
    if lic in ("none","unknown"):
        conditions.append("no_or_unclear_license_default_all_rights_reserved")
    if lic == "custom":
        conditions.append("custom_license_requires_human_legal_review")
    if "NC" in lic:
        conditions.append("noncommercial_only")
    if lic.endswith("SA-4.0"):
        conditions.append("share_alike")
    if "ND" in lic:
        conditions.append("no_derivatives")
    if attribution:
        conditions.append("attribution_required")
    use_allowed = {"commercial": commercial, "redistribution": redistribution,
                   "ai_training": training,
                   "download": lic not in ("none","unknown","custom"),
                   "browse_metadata": True}.get(intended_use)
    if use_allowed is None:
        raise ValueError(f"unknown_intended_use:{intended_use}")
    return {"license": lic, "commercial_allowed": commercial,
            "redistribution_allowed": redistribution,
            "ai_training_allowed": training,
            "download_allowed_by_license": lic not in ("none","unknown","custom"),
            "attribution_required": attribution,
            "intended_use": intended_use, "intended_use_allowed": use_allowed,
            "conditions": conditions,
            "speaker_consent_separately_required": True,
            "note": "许可证不自动等于发音人/说话人个人信息处理授权，须另行核实。"}
