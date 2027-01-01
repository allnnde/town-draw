# Spec Delta

## MODIFIED Requirements

### Requirement: Editor state exports as a MapProject JSON file

The editor SHALL export a local versioned JSON project containing metadata, dimensions, separate sketch and generated objects, a reproducible generation seed and applicable demand/morphology settings. Derived planning graphs and parcels SHALL NOT become independent persisted sources of truth.

#### Scenario: User exports JSON

- **WHEN** the user clicks `Exportar JSON`
- **THEN** the downloaded project contains metadata, dimensions, sketch objects and the canonical generated map, generation seed and demand/morphology settings using the current format version

#### Scenario: User exports after changing a demand setting

- **WHEN** a residential intention has been changed to inhabitants mode or an explicit morphology and the project is exported
- **THEN** those settings are preserved without being inferred from the generated visual objects

### Requirement: JSON import replaces editor state

Importing a supported local JSON project SHALL replace metadata, dimensions, semantic intentions, saved visual output and generation settings together, with selection cleared. Geometry normalization that invalidates saved output SHALL continue to clear that output; adding compatible setting defaults alone SHALL NOT clear it.

#### Scenario: User imports a valid project

- **WHEN** the user selects a valid project in a supported format version
- **THEN** its dimensions, sketch objects, saved generated objects and settings replace the current project together and selection is cleared

#### Scenario: Legacy geometry requires normalization

- **WHEN** imported brush coverage must be converted or zone geometry must be clamped by the existing normalization rules
- **THEN** the normalized intentions are loaded and invalidated generated output is cleared

#### Scenario: Only generation setting defaults are added

- **WHEN** a valid legacy polygon project lacks the newly introduced generation settings
- **THEN** compatible defaults are added while saved canonical generated maps remain available

## ADDED Requirements

### Requirement: Existing projects receive compatible generation defaults

Existing version-one and version-two projects SHALL remain importable with polygon and legacy brush coverage. Residential intentions without new options SHALL use their existing density in density mode with automatic morphology; road hierarchy and other zone densities SHALL retain their meaning. Missing seeds SHALL receive a stable project-derived seed.

#### Scenario: A previous polygon project is imported

- **WHEN** a version-one project contains residential polygons and density values but no demand mode, morphology or seed
- **THEN** it loads with those densities, density mode, automatic morphology and a stable seed derived from project identity

#### Scenario: A previous brush project is imported

- **WHEN** a supported project contains only legacy brush coverage for a zone
- **THEN** the existing geometry normalization makes it usable and preserves its type and density

#### Scenario: The same legacy project is imported twice

- **WHEN** the same project identity and contents are imported in separate sessions
- **THEN** their generation defaults and derived seed are identical

### Requirement: Generation settings survive a project round trip

Exporting and importing a current-format project SHALL preserve seed, dimensions, road hierarchies, residential demand mode, demand values, morphology and non-residential densities. Regenerating identical normalized inputs with the same generator version SHALL reproduce identical output.

#### Scenario: User reloads an inhabitants-driven city

- **WHEN** a city intention with an inhabitants target is exported and imported
- **THEN** the target, inhabitants mode, city morphology, seed and other semantic settings remain unchanged

#### Scenario: User regenerates a reloaded project

- **WHEN** a current-format project is reloaded without geometry normalization changes and generated with the same generator version
- **THEN** its generated output is identical to generation before export

### Requirement: Invalid generation settings leave the current project intact

Unsupported format versions or invalid generation settings SHALL cause import failure without replacing any current editor data. Inhabitants mode SHALL require a finite non-negative integer target; any retained target SHALL also be valid. Densities SHALL be finite supported values and demand/morphology identifiers recognized values.

#### Scenario: A population target is invalid

- **WHEN** an imported project contains a negative, fractional or non-finite inhabitants target
- **THEN** import is rejected with an understandable indication and the current project remains unchanged

#### Scenario: A future or malformed setting is imported

- **WHEN** a project uses an unsupported version or an unrecognized demand or morphology value
- **THEN** import is rejected without partially replacing the current project

#### Scenario: Inhabitants mode has no target

- **WHEN** an imported residential intention selects inhabitants mode without a population target
- **THEN** import is rejected without inferring an unspecified demand or replacing the current project
