"""Domain layer: entities, value objects, and ports.

This layer is framework-free. It must not import FastAPI, SQLAlchemy, hashing/JWT
libraries, or any other infrastructure concern — dependencies point inward toward it.
"""
