# Spec Delta

## MODIFIED Requirements

### Requirement: Semantic sketch objects are created by drawing tools

Drawing tools SHALL create editable semantic intentions rather than pixels or final map geometry. Zone strokes SHALL record typed approximate region coverage, and road strokes SHALL record approximate direction and route with a selected hierarchy. The preview SHALL communicate the intention being drawn.

#### Scenario: User draws a river

- **WHEN** the river tool is dragged across the viewport and released
- **THEN** a river intention stores its accumulated points and width without committing a final settlement layout

#### Scenario: User draws a road

- **WHEN** the road tool is dragged across the viewport and released
- **THEN** a road intention stores the approximate route and selected main, secondary or path hierarchy

#### Scenario: User paints a zone with a round brush

- **WHEN** the user drags a residential, market, forest or industrial zone tool
- **THEN** the editor records editable typed region coverage expressing approximate placement of that use

#### Scenario: Zone brush preview is visible in real time

- **WHEN** a zone stroke is in progress
- **THEN** the viewport previews its growing intention coverage before release

#### Scenario: Painted zones remain semantic objects

- **WHEN** a zone stroke completes
- **THEN** its saved coverage remains editable and exportable, independently of subsequently generated geometry

### Requirement: Object selection updates state and inspector

Selecting a sketch intention SHALL highlight it and show its basic properties and applicable editable generation controls. Changing those controls SHALL update the selected intention without directly editing generated objects.

#### Scenario: User selects an object

- **WHEN** the select tool clicks near a sketch object
- **THEN** that object becomes selected, is highlighted and has its type, basic properties and applicable controls shown in the inspector

#### Scenario: User clicks empty space with select

- **WHEN** the select tool clicks where no sketch object is close enough
- **THEN** selection is cleared

#### Scenario: User changes a selected road's hierarchy

- **WHEN** the user changes the hierarchy control of a selected road intention
- **THEN** its main, secondary or path setting is updated and is used by the next generation

### Requirement: Brush zones support detailed editing density

Zone tools SHALL support organic approximate coverage with round brush gestures. Saved contours SHALL preserve intentional placement and meaningful separate components while permitting simplification of stroke noise; the editor SHALL identify these contours as planning intentions rather than exact generated boundaries.

#### Scenario: User paints an irregular forest edge

- **WHEN** the user paints overlapping forest brush passes
- **THEN** the intention has an irregular semantic contour that communicates the desired forest location

#### Scenario: User paints a narrow region detail

- **WHEN** the user paints a narrow detail
- **THEN** it remains represented in the editable intention while generation can reorganize it according to physical feasibility and the bounded adaptation rule

## ADDED Requirements

### Requirement: Residential demand controls have one authoritative mode

The inspector SHALL offer density-driven demand by default and approximate inhabitants-driven demand as an alternative for residential intentions. Only the selected mode SHALL govern generation. The UI SHALL distinguish requested demand, resulting occupation and estimated population capacity.

#### Scenario: User edits density

- **WHEN** a residential intention uses density mode
- **THEN** its density control governs demand and inhabitants are shown as an estimate after generation rather than as an independent competing target

#### Scenario: User edits inhabitants

- **WHEN** the user selects inhabitants mode and enters a non-negative integer target
- **THEN** that target governs demand and resulting density depends on available space

#### Scenario: User switches demand mode

- **WHEN** the user switches between density and inhabitants modes
- **THEN** the new mode starts from the equivalent current planned demand where available, and the inactive control no longer governs generation

#### Scenario: User selects a non-residential zone

- **WHEN** a forest, market or industrial intention is selected
- **THEN** its density control governs type-specific occupation and no inhabitants target is applied to that zone

### Requirement: Settlement morphology is configurable

Residential intentions SHALL offer automatic, medieval village and medieval city morphology. Automatic SHALL be the default. Morphology and demand SHALL be independent controls; choosing a city SHALL NOT fabricate inhabitants or force unsafe density.

#### Scenario: User chooses a village

- **WHEN** a residential intention is set to medieval village
- **THEN** its next generation uses open village morphology for its requested demand

#### Scenario: User chooses a city

- **WHEN** a residential intention is set to medieval city
- **THEN** its next generation uses compact city organization within available capacity

#### Scenario: User leaves automatic selected

- **WHEN** an automatic residential intention is generated
- **THEN** the resulting summary identifies the morphology selected from its demand and available area

### Requirement: Road drawing exposes its hierarchy

The road tool SHALL expose main, secondary and path hierarchy before drawing, with main as the default for new strokes. The selected hierarchy SHALL be visible and SHALL persist on the resulting road intention; existing imported road types SHALL retain their values.

#### Scenario: User draws a principal guide

- **WHEN** the user draws a new road without changing its initial hierarchy
- **THEN** it becomes a main road intention

#### Scenario: User changes the drawing hierarchy

- **WHEN** secondary or path is selected before drawing
- **THEN** the completed stroke records that hierarchy

### Requirement: Sketch and generated result have distinct views

The editor SHALL distinguish an editable sketch view from a generated map view. Successful generation SHALL present the map without planning guides obscuring it; the user SHALL be able to return to the sketch, and activating a drawing tool SHALL return to editable intentions.

#### Scenario: User examines the generated map

- **WHEN** generation succeeds
- **THEN** the generated map is shown without sketch zone fills or approximate road guides being mistaken for generated geography

#### Scenario: User resumes sketching

- **WHEN** the user returns to the sketch view or activates a drawing tool
- **THEN** editable intentions and their previews become visible and tools act on sketch data

### Requirement: Generation limitations are understandable

The editor SHALL display realized occupation and estimated residential fulfillment, identifying insufficient space, unreachable areas and calculation limits in user-facing terms. Editing generation inputs SHALL mark the displayed result as needing regeneration until a fresh result replaces it.

#### Scenario: Requested population does not fit

- **WHEN** generation cannot provide enough valid residential capacity
- **THEN** the UI shows requested and estimated fulfilled inhabitants and identifies insufficient space for the affected intention

#### Scenario: A district cannot connect

- **WHEN** an occupied component cannot reach the intended shared circulation
- **THEN** the UI identifies the affected area and the connection limitation

#### Scenario: User edits a generated map's intentions

- **WHEN** geometry, demand or morphology changes after generation
- **THEN** the previous result is identified as needing regeneration and its old summary is not presented as fulfillment of the new inputs

#### Scenario: Generation reaches a calculation limit

- **WHEN** work budgets limit the generated result
- **THEN** the UI distinguishes that limit from a physical lack of land
