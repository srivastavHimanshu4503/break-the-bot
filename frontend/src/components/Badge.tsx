/**
 * Compatibility shim: the shared `Badge` now delegates to the design-system primitive
 * (`ui/Badge`), so existing usages (`variant="neutral" | "success" | "muted"`) pick up the
 * modernized, token-driven styling without any call-site changes. New code can import the
 * richer primitive (more variants) directly from "@/src/components/ui".
 */
export { Badge } from "@/src/components/ui/Badge";
