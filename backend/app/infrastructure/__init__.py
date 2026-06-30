"""Infrastructure layer: adapters to external systems (database, LLM providers, ...).

Per the dependency rule, code here implements ports defined inward; the domain and
application layers depend on the interfaces, never on these concrete adapters.
"""
