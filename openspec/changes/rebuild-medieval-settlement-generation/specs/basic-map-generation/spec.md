# Spec Delta

## MODIFIED Requirements

### Requirement: Generated data is derived from sketch data

The generator SHALL derive the generated map from the current semantic sketch, map dimensions and generation settings, without mutating the sketch. Generated visual objects and the generation summary SHALL remain separate from editable intentions.

#### Scenario: User generates a map

- **WHEN** the user clicks `Generar mapa`
- **THEN** the current sketch, dimensions and generation settings determine the generated visual objects and summary stored by the editor

#### Scenario: Sketch remains unchanged after generation

- **WHEN** generation completes, including a result that adapts zone boundaries or road routes
- **THEN** existing sketch objects retain their ids, geometry and type-specific properties

### Requirement: Generator maps sketch types to MVP visual objects

The generator SHALL transform supported sketch types and their spatial intentions into coherent generated rivers, roads, trees, buildings, market stalls, industrial structures, circulation and bridges, using the existing visual object types.

#### Scenario: Rivers and roads generate visual lines

- **WHEN** the sketch contains usable river and road intentions
- **THEN** the result includes renderable rivers and roads adapted to their intended location, direction and physical constraints

#### Scenario: Forest zones generate trees

- **WHEN** a forest intention has available non-blocked space and positive density
- **THEN** trees occupy its resolved forest area while respecting circulation and water

#### Scenario: Village zones generate buildings and streets

- **WHEN** a residential intention has positive demand and available space
- **THEN** the result includes buildings and accessible circulation following its resolved village or city morphology

#### Scenario: Market zones generate stalls and aisles

- **WHEN** a market intention has available space and positive density
- **THEN** market stalls have usable aisles connected to the shared circulation where reachable

#### Scenario: Industrial zones generate industrial structures and service roads

- **WHEN** an industrial intention has available space and positive density
- **THEN** industrial structures have usable service access integrated with the shared circulation where reachable

### Requirement: Generated rendering is isolated from sketch rendering

Generated objects SHALL be rendered on the generated layer, with planning zone fills hidden by default. Connected roads and paths SHALL appear as continuous circulation surfaces, including transitions of width and bridge approaches.

#### Scenario: Generated objects are visible without zone fill clutter

- **WHEN** generated objects exist for a painted intention
- **THEN** rivers, roads, trees, buildings, stalls, industrial structures, bridges and streets are visible without the planning area's fill becoming part of the generated map

#### Scenario: Sketch data remains editable after generation

- **WHEN** planning fills are hidden in the generated view
- **THEN** their semantic sketch objects remain selectable, editable, erasable, exportable and regenerable

#### Scenario: A road meets a street

- **WHEN** two generated circulation segments share a valid junction
- **THEN** their rendered connection has no visible gap or duplicated corridor that suggests two unrelated routes

### Requirement: Generation resolves overlapping zone coverage

The generator SHALL resolve overlapping zone intentions into one dominant use at each occupied location. Later painted zones retain priority in original overlapping coverage; adaptation outside that coverage SHALL NOT displace a conflicting dominant use.

#### Scenario: Forest is painted over village

- **WHEN** forest coverage overlaps earlier residential coverage
- **THEN** the overlap generates forest content and does not generate residential buildings there

#### Scenario: Village is painted over forest

- **WHEN** residential coverage overlaps earlier forest coverage
- **THEN** the overlap generates residential content and does not generate forest trees there

#### Scenario: Market and industrial zones overlap

- **WHEN** market and industrial intentions overlap
- **THEN** the deterministic painted-priority rule assigns only the winning activity use to each overlapping occupied location

#### Scenario: Adapted residential edge approaches a forest

- **WHEN** a residential layout expands within its permitted local adaptation area
- **THEN** it uses unassigned space and does not replace the dominant forest content of a conflicting intention

### Requirement: Generated placement is organic and coherent

The generator SHALL organize structures by circulation, access, demand and settlement morphology, with bounded deterministic variation. Density SHALL affect occupation and compactness within valid type-specific dimensions; zone size alone SHALL NOT scale up individual buildings or impose a fixed object count.

#### Scenario: Village generation avoids perfect grids

- **WHEN** the open village morphology is generated
- **THEN** houses form irregular groups and frontage along usable paths, with open gaps appropriate to the demand

#### Scenario: Organic output remains coherent

- **WHEN** the same sketch, dimensions and settings are generated repeatedly
- **THEN** placement and circulation remain identical

#### Scenario: Zone size does not dictate object spacing

- **WHEN** two residential intentions have the same density setting and morphology but different available areas
- **THEN** their structure dimensions and minimum clearances follow the same configured typology and the larger area can accommodate more buildings

#### Scenario: Small zones do not over-compress structures

- **WHEN** available land cannot meet the requested demand while respecting valid footprints, circulation and access
- **THEN** the generator retains those constraints, reduces fulfilled demand and reports the limitation

#### Scenario: Compact frontage has a readable alignment

- **WHEN** a compact city's street orientation supports aligned frontage
- **THEN** buildings can align with that street while retaining valid parcels, bounded variation and access

### Requirement: Settlements and activity zones generate internal circulation

The generator SHALL coordinate circulation and structure layout across residential, market and industrial intentions. Every accepted structure SHALL have usable access to its component's circulation; reachable neighboring districts and guided roads SHALL share connected circulation without independent overlapping skeletons.

#### Scenario: Village generates streets between houses

- **WHEN** a residential intention produces multiple buildings
- **THEN** streets or paths serve their frontages and preserve full-footprint clearance

#### Scenario: Market generates aisles between stalls

- **WHEN** a market intention produces multiple stalls
- **THEN** stalls have unobstructed access to connected aisles with usable gaps

#### Scenario: Industrial zone generates service roads

- **WHEN** an industrial intention produces multiple structures
- **THEN** structures have unobstructed access to connected service circulation

#### Scenario: Populated district connects to a nearby main road

- **WHEN** an occupied district and a guided principal road can be connected within the map through available land or an accepted bridge
- **THEN** a usable route connects district circulation to that road

#### Scenario: Blocked road access is not forced

- **WHEN** a connection cannot be built without crossing a physical blocker or using an invalid bridge
- **THEN** the result does not fabricate a connection and reports the separated component

#### Scenario: District circulation remains deterministic

- **WHEN** the same input and generation settings are used again
- **THEN** streets, aisles, service roads and access connections remain identical

#### Scenario: Adjacent activity zones share an access road

- **WHEN** residential, market and industrial intentions approach the same road corridor
- **THEN** their accesses join one shared route instead of duplicating that corridor for each zone

### Requirement: Generated structures include deterministic visual variation

Generated structures SHALL have deterministic type-appropriate variation in size, rotation and appearance. Rotation SHALL follow accessible frontage with bounded variation, and every varied footprint SHALL remain valid. Previously saved visual objects without optional variation fields SHALL remain renderable.

#### Scenario: Buildings have varied rotation and size

- **WHEN** residential buildings are generated
- **THEN** their dimensions and orientations vary within typology bounds and follow their serving streets rather than arbitrary world-origin angles

#### Scenario: Markets and industry vary by type

- **WHEN** market or industrial structures are generated
- **THEN** their variation preserves aisles, service access and full-footprint clearance, and older saved objects still render with compatible defaults

### Requirement: Generation integrates existing roads and rivers into zone layouts

The generator SHALL use road sketches as location, hierarchy and direction guides and river sketches as water intentions. Resolved water geometry SHALL constrain all occupied land and circulation; generated routes SHALL integrate with district layouts while allowing bounded adaptation of the road sketch.

#### Scenario: Existing roads guide settlement access

- **WHEN** a populated intention overlaps or approaches a road guide
- **THEN** its shared circulation and frontages follow and connect to the guide's resolved route where feasible

#### Scenario: Rivers shape nearby layouts

- **WHEN** an intention approaches resolved water
- **THEN** structures and terrestrial circulation use available banks with valid clearance

#### Scenario: Road and river conflict results remain respected

- **WHEN** a crossing is resolved as a bridge or a separated route
- **THEN** structures and local paths respect that resolution and do not independently cross blocked water

## ADDED Requirements

### Requirement: Sketch coverage expresses bounded spatial intent

The generator SHALL treat zone contours and road polylines as orientative inputs. Resolved content SHALL remain associated with its intended location and type; adaptation SHALL stay within a bounded local envelope and SHALL respect map bounds, resolved water and conflicting dominant zone uses.

#### Scenario: A noisy contour is reorganized

- **WHEN** a painted residential edge contains small protrusions or recesses
- **THEN** the generated layout can smooth or reorganize that edge within the local envelope while the saved sketch remains unchanged

#### Scenario: A road stroke is approximate

- **WHEN** a road guide contains small deviations incompatible with a coherent layout
- **THEN** the generated road follows the guide's overall location and direction while adjusting those deviations

#### Scenario: Two intentions are spatially separate

- **WHEN** two usable zone components are separated beyond their adaptation envelopes
- **THEN** the generator preserves their distinct locations instead of moving all content into one convenient component

### Requirement: Road intersections and shared corridors are resolved

Generated terrestrial circulation SHALL form a consistent network: intersecting traversable routes share a junction, close endpoints either join validly or remain visibly separated, and coincident corridors are merged. Invalid short or acute connections SHALL be adjusted or rejected.

#### Scenario: Two generated roads cross

- **WHEN** two terrestrial roads intersect
- **THEN** the crossing is a traversable junction shared by both routes

#### Scenario: A branch approaches a road

- **WHEN** a branch endpoint can join a nearby road with valid geometry
- **THEN** it joins that road as a continuous connection rather than stopping ambiguously near it

#### Scenario: A district route follows an existing corridor

- **WHEN** a proposed street coincides with accepted circulation
- **THEN** the result reuses the corridor instead of drawing a second overlapping route

#### Scenario: Fractional split endpoints resolve to the same corridor

- **WHEN** splitting and canonicalizing fractional road endpoints makes a candidate subsegment coincide with an accepted route
- **THEN** the shared subsegment is represented once, preserving its valid extensions and connected junctions in either traversal direction

### Requirement: Population demand relates to usable area

Residential intentions SHALL support an approximate inhabitants target. Required residential capacity and usable area SHALL determine planned density; no inhabitants or daily activity are simulated. Fulfilled population SHALL NOT exceed the capacity of accepted accessible buildings.

#### Scenario: More population on the same land

- **WHEN** a larger inhabitants target is requested on otherwise identical, sufficiently capacious land
- **THEN** planned residential demand and density increase, with more occupation or a more compact layout within valid typology limits

#### Scenario: The same population has less space

- **WHEN** the same inhabitants target is applied to a smaller usable residential area
- **THEN** planned population density increases and the layout becomes more compact if feasible, or reports insufficient capacity

#### Scenario: A very large target exceeds capacity

- **WHEN** requested inhabitants exceed the residential capacity that can be built
- **THEN** the summary distinguishes requested inhabitants, estimated fulfilled inhabitants and unmet demand without generating collisions

### Requirement: Density is an alternative demand control

Residential intentions SHALL default to density-driven demand, with density and inhabitants modes being mutually exclusive authoritative inputs. Density-driven demand SHALL scale with usable area; forest, market and industrial density SHALL control their own occupation without adding inhabitants.

#### Scenario: Density is increased

- **WHEN** density is increased on otherwise identical feasible land
- **THEN** planned occupation increases and the result becomes more occupied or compact, up to capacity

#### Scenario: Density is unchanged on a larger area

- **WHEN** a larger usable residential area uses the same density setting and morphology
- **THEN** its planned residential demand and estimated population capacity increase rather than stopping at a fixed per-zone building limit

#### Scenario: Demand is zero

- **WHEN** a residential intention requests zero density or zero inhabitants
- **THEN** it generates no residential buildings, while independently justified shared circulation remains possible

### Requirement: Medieval settlement morphologies share one network

The generator SHALL support open medieval villages and compact medieval cities, with automatic or explicit selection per residential intention. Both morphologies SHALL use the same rules for road connectivity, physical clearance and access, and SHALL coexist within one map.

#### Scenario: An open village is requested

- **WHEN** village morphology is selected with feasible low occupation
- **THEN** buildings form open roadside groups and plots without requiring all local roads to enclose urban blocks

#### Scenario: A compact city is requested

- **WHEN** city morphology is selected with feasible high occupation
- **THEN** streets form readable compact neighborhoods with subdivided accessible plots and connected circulation

#### Scenario: Automatic morphology is selected

- **WHEN** an intention uses automatic morphology
- **THEN** its demand, usable area and compactness determine a stable village or city layout and the summary identifies the selected morphology

### Requirement: Accepted structures have valid footprints and frontage

Each generated building, stall or industrial structure SHALL fit its resolved plot or activity space with its complete rotated footprint and required clearance. It SHALL have unobstructed frontage or short frontage access to appropriate circulation; unusable residual space SHALL remain unbuilt.

#### Scenario: A center fits but a corner does not

- **WHEN** a structure center is valid but its rotated footprint crosses water, a map boundary, a conflicting use, another structure or a circulation corridor
- **THEN** the candidate is adjusted to a fully valid position or omitted

#### Scenario: A plot is landlocked

- **WHEN** a residual plot has no usable circulation access
- **THEN** it is reorganized to gain valid access or remains unbuilt

#### Scenario: A concave boundary cuts through an edge

- **WHEN** a structure edge crosses a blocked recess even though all its corners lie on permitted land
- **THEN** the footprint is rejected or adjusted using its full geometry

### Requirement: Water crossings are resolved by geometry and connection need

Road-water crossings SHALL be independent of road/river drawing order. A crossing SHALL use a valid bridge with land approaches when justified by a principal route or required district connection; otherwise the route SHALL avoid water or remain separated with a reported limitation. Local paths SHALL cross water only through accepted bridges.

#### Scenario: Stroke order is changed

- **WHEN** the relative order of geometrically identical road and river intentions changes without changing zone priority
- **THEN** the same road-water crossing and bridge decision results

#### Scenario: A principal guide crosses a bridgeable river

- **WHEN** a principal route requires crossing water and a usable crossing with land approaches exists within its adaptation envelope
- **THEN** one bridge connects the route across the water and blocks ordinary structure placement on its crossing

#### Scenario: Water cannot be crossed validly

- **WHEN** no feasible crossing or land detour can connect the requested route
- **THEN** no terrestrial segment is drawn across water and the summary identifies the missing connection

### Requirement: Generation reports capacity and bounded work

Generation SHALL terminate within explicit input-dependent work budgets and provide a summary of realized occupation, estimated residential capacity, unmet demand and unreachable components. Reaching a budget SHALL preserve valid accepted geometry and SHALL be distinguished from insufficient physical capacity.

#### Scenario: A large district exceeds the old fixed count

- **WHEN** a district has demand and valid accessible space for more than 38 buildings
- **THEN** generation can exceed 38 buildings without an arbitrary per-zone cap

#### Scenario: A calculation budget is reached

- **WHEN** a generation stage exhausts its work budget
- **THEN** the result remains geometrically valid and reports that calculation, rather than available land alone, limited fulfillment

#### Scenario: No useful land remains

- **WHEN** an occupied intention is fully blocked or has no constructible component
- **THEN** the summary identifies the affected intention and its unmet demand instead of silently claiming successful occupation

### Requirement: Generation uses stable spatial identity

Identical project seed, semantic inputs and dimensions SHALL produce identical output. Random variation SHALL NOT depend on unrelated sketch-array positions. Changing a spatially unrelated intention SHALL preserve existing local layouts when shared network constraints and effective coverage do not change.

#### Scenario: An unrelated intention is inserted

- **WHEN** a distant non-overlapping intention is inserted without changing an existing component's effective coverage or network constraints
- **THEN** existing local structure variation and circulation remain unchanged

## REMOVED Requirements

### Requirement: Road and water conflicts are order-aware

**Reason**: El usuario define el boceto como una intención espacial. El orden temporal de carreteras y ríos no debe decidir la conectividad física del resultado.

**Migration**: Los proyectos guardados conservan sus objetos visuales cuando no requieren normalización geométrica. La siguiente generación aplica `Water crossings are resolved by geometry and connection need`; la prioridad de pintado entre zonas permanece vigente.
