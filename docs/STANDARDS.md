Follow these coding guidelines:

- Be thoughtful and careful about naming things so that code is expressive and easy to read
- Don't comment out unused code; delete it
- Favour short function names and methods with one purpose
- Make code readable so that only very short comments are needed, and mostly comment why
- Clean abstractions with clear sepration of concerns, but don't abstract before it's needed
- Avoid brittle tests that are tied to implementation specifics

## Principles

- **SOLID:** single responsibility per class, depend on abstractions, keep interfaces small and focused.
- **DRY:** extract shared behavior, but do not couple unrelated concepts just to remove duplication.
- **KISS:** prefer the simplest design that satisfies the requirement.
- **YAGNI:** do not build abstractions for hypothetical future needs.
- **Composition over inheritance.**
- **Explicit over implicit:** clear names, explicit types at public boundaries, and no hidden global state.

