# tooling/typecheck-gate Specification

## Purpose

Covers the repository's type check: that it is clean, that it covers the test files the production build ignores, that a type error fails CI, and that it runs on a checkout that has never been built.

## Requirements

### Requirement: The repository type-checks cleanly
The whole repository SHALL pass the type check with no errors, including the files the production build does not check. A developer running the type check SHALL see no errors.

#### Scenario: The type check runs clean
- **WHEN** the type check is run over the repository
- **THEN** it reports no errors
- **AND** it exits successfully

#### Scenario: A test file that does not type-check is an error
- **WHEN** a test file contains a type error
- **THEN** the type check reports it
- **AND** the type check exits with a failure

### Requirement: The type check covers the test files
The type check SHALL cover every file in the repository, including test files and the script-style specification files. The files the production build deliberately ignores SHALL NOT be ignored by the type check.

#### Scenario: An error in a test file is reported
- **WHEN** a `*.test.ts`, `*.test.tsx` or `*.spec.ts` file contains a type error
- **THEN** the type check reports it

#### Scenario: Script-style specification files have their own scope
- **WHEN** two script-style specification files each declare a name of their own
- **THEN** the type check does not report them as redeclaring each other

### Requirement: A type error fails CI
A CI workflow SHALL run the type check on every push and every pull request, and a type error SHALL fail that workflow. The workflow SHALL run the same command a developer runs locally.

#### Scenario: A pull request introduces a type error
- **WHEN** a pull request introduces a type error in any file, test files included
- **THEN** the type check workflow fails

#### Scenario: The workflow runs the same command as the developer
- **WHEN** the type check workflow runs
- **THEN** it runs the repository's type check script
- **AND** a developer running that script locally sees the same result

### Requirement: A fresh checkout type-checks
The type check SHALL run on a checkout that has never been built. The build-time generated file the source imports SHALL exist before the type check runs, so that a fresh checkout reports the same errors — or the same absence of errors — as a checkout that has been built.

#### Scenario: A fresh checkout type-checks
- **WHEN** the type check runs on a checkout with no previous build
- **THEN** the generated file the source imports is present
- **AND** the type check does not report it as a missing module

#### Scenario: The build still stamps the build id
- **WHEN** a build finishes
- **THEN** the generated file carries the build's id, as it did before
