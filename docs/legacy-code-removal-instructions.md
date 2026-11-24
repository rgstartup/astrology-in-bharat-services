Act as a senior software architect reviewing the **OpenWolf documentation and the NestJS backend codebase**.

Your task is to identify deprecated elements that should eventually be removed and create a **separate tracking document** so they can be cleaned up systematically later.

### Scope

Review both:

1. **OpenWolf documentation/configuration**
2. **NestJS backend source code**

Follow the existing project/documentation structure and conventions when deciding where to create the new inventory file.

---

## 1. Identify deprecated elements

Find elements that are:

- Explicitly marked as `deprecated`
- Annotated with `@deprecated`
- Documented as deprecated
- Clearly identified by the project as legacy code that should be removed later

Do **not** classify something as deprecated simply because it appears old, unused, or could be improved.

For each deprecated element, record:

| Field                  | Description                                                                                                             |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| **Element**            | Exact element name                                                                                                      |
| **Type**               | Component, service, controller, provider, function, hook, class, type, interface, constant, module, config, route, etc. |
| **File path**          | Exact path where it is defined                                                                                          |
| **Location**           | Line number or relevant section                                                                                         |
| **Reason**             | Why it is deprecated, if known                                                                                          |
| **Replacement**        | Recommended replacement, if one exists                                                                                  |
| **Removal difficulty** | Easy / Moderate / Hard                                                                                                  |
| **Consumers**          | Code that currently depends on it                                                                                       |
| **Dependency level**   | None / Internal / Multiple / Critical                                                                                   |
| **Removal notes**      | What needs to happen before it can safely be removed                                                                    |

---

## 2. Perform dependency analysis

Do not assume that a deprecated element can simply be deleted.

For every deprecated element, search the codebase for its usage and determine:

- Who imports or references it?
- Is it used by multiple modules?
- Is it part of a public/shared API?
- Does it have NestJS dependency-injection consumers?
- Is it referenced by controllers, services, modules, guards, interceptors, pipes, decorators, or configuration?
- Is it referenced dynamically and therefore difficult to detect through normal imports?
- Does removing it require database/schema/configuration changes?
- Does removing it require changes in OpenWolf documentation or agent instructions?

Classify the dependency situation as:

### `No active consumers`

No meaningful references were found. Likely safe to remove.

### `Internal consumers`

Used by a small number of internal components that can be migrated relatively easily.

### `Multiple consumers`

Used across multiple modules/features and requires coordinated migration.

### `Critical/shared dependency`

Widely used, exposed through shared infrastructure, or coupled to important application behavior.

---

## 3. Assess removal difficulty

Use these definitions consistently:

### Easy

The element can likely be removed directly because:

- It has no active consumers, or
- Its consumers are trivial to migrate.
- No architectural or database changes are required.

### Moderate

Removal requires:

- Updating several consumers,
- Replacing an API,
- Refactoring a small feature/module, or
- Coordinating changes across a few files.

### Hard

Removal requires substantial work such as:

- Architectural changes,
- Migration of multiple modules,
- Database/schema changes,
- Public API changes,
- Significant dependency migration,
- Runtime/configuration changes, or
- Careful staged rollout.

Do not judge difficulty based only on the number of references. Consider the **nature of the dependency**.

---

## 4. Create a separate inventory document

Create a dedicated documentation file specifically for tracking deprecated elements.

Use the project's existing documentation conventions and place it in the appropriate documentation location.

The document should contain:

### Overview

Explain:

- The purpose of the inventory.
- That deprecated elements are intentionally **not being removed yet**.
- That this document is used to track dependencies and future cleanup work.

### Summary

Provide a table such as:

| Element | Type | File | Difficulty | Dependencies | Status |
| ------- | ---- | ---- | ---------- | ------------ | ------ |

### Detailed inventory

For every deprecated element, provide a detailed entry containing all relevant information.

### Removal groups

At the end, group the elements into:

#### Safe to remove

Deprecated elements with no active consumers or negligible migration work.

#### Requires consumer migration

Deprecated elements that still have active consumers.

#### Requires architectural work

Deprecated elements whose removal requires broader refactoring, schema changes, configuration changes, or coordinated migration.

---

## 5. NestJS-specific checks

For the NestJS backend, pay particular attention to:

- Controllers
- Services
- Providers
- Modules
- Guards
- Interceptors
- Pipes
- Filters
- Decorators
- Middleware
- DTOs
- Entities/models
- Database schemas
- Repositories/data-access code
- Configuration
- Shared utilities
- Event handlers
- WebSocket gateways
- WebSocket handlers
- Cron/scheduled jobs
- Queues/workers
- External integrations

Also check whether a deprecated provider is registered through a NestJS module even when direct usage is not obvious.

For deprecated database-related elements, explicitly note whether removal requires:

- Schema migration
- Data migration
- Dropping a table/column/index/enum
- Removing configuration
- Removing related queries or services

---

## 6. Accuracy requirements

- Preserve the **exact element names**.
- Preserve the **exact file paths**.
- Do not modify or delete deprecated code.
- Do not modify unrelated documentation.
- Do not label unused code as deprecated unless the project explicitly indicates that it is deprecated.
- Search for consumers before declaring something safe to remove.
- If dependency analysis is inconclusive, explicitly mark it as **Unknown** rather than guessing.
- If the same element is consumed from multiple locations, list all meaningful consumers.
- Prefer concrete evidence from the codebase over assumptions.

### Final response

After creating the inventory document, report:

1. The path of the newly created documentation file.
2. The total number of deprecated elements found.
3. How many are:

   - Easy to remove
   - Moderate
   - Hard

4. Any particularly important dependencies or migration risks.
5. Confirm that **no deprecated code was removed or modified**.
