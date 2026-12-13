"""S05-A nationwide dialect resource discovery (metadata only)."""
from .channels import load_channels, validate_channels, channel_ids
from .regions import region_nodes, validate_hierarchy, load_regions_raw
from .search_plan import KEYWORDS, generate_search_plan, plan_summary
from .registry import Registry, GateError, DuplicateError, production_stats
from .licenses import evaluate_license, normalize_license
from .compliance import check_access_method, ComplianceError
__all__ = ["load_channels","validate_channels","channel_ids","region_nodes",
 "validate_hierarchy","load_regions_raw","KEYWORDS","generate_search_plan",
 "plan_summary","Registry","GateError","DuplicateError","production_stats",
 "evaluate_license","normalize_license","check_access_method",
 "ComplianceError"]
