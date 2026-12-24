"""Markets: the same trade demos for Australia, the United States and the United Kingdom.

trades.py holds the Australian masters. A market changes the words (spelling, trade names, local terms),
phone and address formats, the licence or registration a customer looks for, and the stock photos.
gen.py and worker/demo.js both use this file (via demo-packs.js), so keep them in step and run parity.py.

  market_of(lead)   'AU', 'US' or 'UK': lead['Market'] if set, else worked out from the state/county and phone.
  loc(text, m)      the market's word swaps, keeping capitals (colour -> color, end-of-lease -> move-out).
  mpack(key, m)     a trade pack in the market's words, with its own services where the trade works differently.
"""
import copy, re

AU_STATES = ['NSW', 'VIC', 'QLD', 'WA', 'SA', 'TAS', 'ACT', 'NT']
US_STATES = {'AL': 'Alabama', 'AK': 'Alaska', 'AZ': 'Arizona', 'AR': 'Arkansas', 'CA': 'California', 'CO': 'Colorado', 'CT': 'Connecticut',
  'DE': 'Delaware', 'DC': 'District of Columbia', 'FL': 'Florida', 'GA': 'Georgia', 'HI': 'Hawaii', 'ID': 'Idaho', 'IL': 'Illinois',
  'IN': 'Indiana', 'IA': 'Iowa', 'KS': 'Kansas', 'KY': 'Kentucky', 'LA': 'Louisiana', 'ME': 'Maine', 'MD': 'Maryland',
  'MA': 'Massachusetts', 'MI': 'Michigan', 'MN': 'Minnesota', 'MS': 'Mississippi', 'MO': 'Missouri', 'MT': 'Montana', 'NE': 'Nebraska',
  'NV': 'Nevada', 'NH': 'New Hampshire', 'NJ': 'New Jersey', 'NM': 'New Mexico', 'NY': 'New York', 'NC': 'North Carolina',
  'ND': 'North Dakota', 'OH': 'Ohio', 'OK': 'Oklahoma', 'OR': 'Oregon', 'PA': 'Pennsylvania', 'RI': 'Rhode Island',
  'SC': 'South Carolina', 'SD': 'South Dakota', 'TN': 'Tennessee', 'TX': 'Texas', 'UT': 'Utah', 'VT': 'Vermont', 'VA': 'Virginia',
  'WA': 'Washington', 'WV': 'West Virginia', 'WI': 'Wisconsin', 'WY': 'Wyoming'}
UK_PLACES = ['england', 'scotland', 'wales', 'northern ireland', 'uk', 'united kingdom', 'great britain', 'gb',
  'bedfordshire', 'berkshire', 'bristol', 'buckinghamshire', 'cambridgeshire', 'cheshire', 'cornwall', 'cumbria', 'derbyshire',
  'devon', 'dorset', 'durham', 'county durham', 'east sussex', 'east yorkshire', 'east riding of yorkshire', 'essex', 'gloucestershire',
  'greater london', 'london', 'greater manchester', 'hampshire', 'herefordshire', 'hertfordshire', 'isle of wight', 'kent',
  'lancashire', 'leicestershire', 'lincolnshire', 'merseyside', 'norfolk', 'north yorkshire', 'northamptonshire', 'northumberland',
  'nottinghamshire', 'oxfordshire', 'rutland', 'shropshire', 'somerset', 'south yorkshire', 'staffordshire', 'suffolk', 'surrey',
  'tyne and wear', 'warwickshire', 'west midlands', 'west sussex', 'west yorkshire', 'wiltshire', 'worcestershire', 'yorkshire',
  'aberdeenshire', 'fife', 'lothian', 'highlands', 'glasgow', 'edinburgh', 'perthshire', 'ayrshire', 'lanarkshire', 'cardiff',
  'gwynedd', 'powys', 'pembrokeshire', 'carmarthenshire', 'glamorgan', 'monmouthshire', 'antrim', 'county antrim', 'down', 'county down',
  'armagh', 'tyrone', 'londonderry', 'fermanagh']

def _w(pairs):
    """Word swaps as [from, to] pairs, longest first (so 'end-of-lease cleaning' wins over 'cleaning')."""
    for a, _ in pairs: assert re.fullmatch(r"[A-Za-z][A-Za-z &'-]*[A-Za-z]", a), a
    return sorted(([a.lower(), b] for a, b in pairs), key=lambda p: -len(p[0]))

# Spelling and everyday words. Australian and British spelling match, so the UK list is about words, not spelling.
US_WORDS = _w([
  ('rego checks', 'state inspections'), ('logbook services', 'scheduled maintenance'), ('ring', 'call'), ('rings', 'calls'), ('sorted', 'handled'), ('rego', 'inspection'), ('renos', 'remodels'), ('reno', 'remodel'), ('cornice', 'crown molding'), ('rendering', 'stucco'), ('paling', 'picket'),
  ('colour', 'color'), ('colours', 'colors'), ('coloured', 'colored'), ('mould', 'mold'), ('mouldy', 'moldy'), ('odour', 'odor'), ('odours', 'odors'),
  ('aluminium', 'aluminum'), ('tyre', 'tire'), ('tyres', 'tires'), ('metre', 'meter'), ('metres', 'meters'), ('centre', 'center'), ('centres', 'centers'),
  ('licence', 'license'), ('licences', 'licenses'), ('licensed', 'licensed'), ('organise', 'organize'), ('organised', 'organized'),
  ('itemised', 'itemized'), ('itemise', 'itemize'), ('neighbour', 'neighbor'), ('neighbours', 'neighbors'), ('favourite', 'favorite'),
  ('labour', 'labor'), ('fibre', 'fiber'), ('grey', 'gray'), ('storey', 'story'), ('programme', 'program'), ('travelling', 'traveling'),
  ('specialise', 'specialize'), ('specialised', 'specialized'), ('customised', 'customized'), ('minimise', 'minimize'),
  ('realise', 'realize'), ('prioritise', 'prioritize'), ('sanitise', 'sanitize'), ('enquiry', 'inquiry'), ('enquiries', 'inquiries'),
  ('pool surrounds', 'pool decks'), ('free quote', 'free estimate'), ('free quotes', 'free estimates'), ('surrounds', 'nearby areas'), ('surrounding suburbs', 'nearby neighborhoods'),
  ('suburb', 'neighborhood'), ('suburbs', 'neighborhoods'), ('your suburb', 'your city or ZIP'), ('fortnightly', 'every two weeks'),
  ('aircon', 'AC'), ('air con', 'AC'), ('rubbish', 'trash'), ('rubbish removal', 'junk removal'), ('green waste', 'yard waste'),
  ('end-of-lease', 'move-out'), ('end of lease', 'move-out'), ('bond', 'security deposit'), ('lounges', 'sofas'), ('lounge', 'sofa'),
  ('skirting boards', 'baseboards'), ('skirting', 'baseboards'), ('architraves', 'trim'), ('downpipes', 'downspouts'), ('downpipe', 'downspout'),
  ('power points', 'outlets'), ('power point', 'outlet'), ('plasterboard', 'drywall'), ('rangehood', 'range hood'), ('benchtops', 'countertops'),
  ('splashbacks', 'backsplashes'), ('splashback', 'backsplash'), ('taps', 'faucets'), ('tap', 'faucet'), ('council', 'city'), ('councils', 'cities'),
  ('alfresco', 'patio'), ('flat-pack', 'furniture assembly'), ('strata', 'HOA'), ('ute', 'truck'),
  ('blackouts', 'power outages'), ('real estate agent', 'realtor'), ('agent', 'property manager'), ('agents', 'property managers'),
  ('Colorbond', 'steel'), ('road base', 'gravel base'), ('bobcats', 'skid steers'), ('bobcat', 'skid steer'), ('reticulation', 'sprinklers'),
  ('cockies', 'roaches'), ('good nick', 'good shape'), ('carted off', 'hauled off'), ('cart it away', 'haul it away'), ('carting it off', 'hauling it off'),
  ('round the house', 'around the house'), ('round here', 'around here'), ('a tin gets opened', 'a can gets opened'), ('tin roofs', 'metal roofs'),
  ('licensed tip', 'licensed dump'), ('out the back', 'out back'), ('deadlocks', 'deadbolts'), ('hot water systems', 'water heaters'), ('hot water system', 'water heater'),
  ('cupboards', 'cabinets'), ('shift', 'move'), ('shifting', 'moving'), ('fit-off', 'trim-out'), ('stormwater', 'storm drains'),
  ('concreters', 'concrete contractors'), ('concreter', 'concrete contractor'), ('pavers in', 'paving contractors in'), ('dams', 'ponds'), ('weatherboards', 'siding'),
  ('gas fitter', 'gas technician'), ('cop the sun', 'take the sun'), ('ceiling cops it', 'ceiling gets it'), ('knock the whole list over', 'get the whole list done'),
  ('mozzies', 'mosquitoes'), ('Aussie', 'American'), ('tradie', 'contractor'), ('tradies', 'contractors'), ('sparkies', 'electricians'),
  ('petrol', 'gas'), ('by SMS and email', 'by text and email'), ('shower screens', 'shower doors'), ('wardrobes', 'closets'), ('robes', 'closets'),
  ('laundries', 'laundry rooms'), ('fibres', 'fibers'), ('hybrid', 'luxury vinyl'), ('timber', 'wood'), ('wardrobe', 'closet'), ('hedging', 'hedge trimming'), ('caravans', 'RVs'), ('bins', 'trash cans'), ('bin', 'trash can'), ('render', 'stucco'), ('turf', 'sod'), ('verandahs', 'porches'), ('verandah', 'porch'),
])
UK_WORDS = _w([
  ('cockies', 'cockroaches'), ('yard', 'garden'), ('yards', 'gardens'), ('backyard', 'back garden'), ('backyards', 'back gardens'), ('couch', 'sofa'),
  ('dams', 'ponds'), ('concreters', 'concrete contractors'), ('concreter', 'concrete contractor'), ('pavers in', 'paving contractors in'), ('stormwater', 'surface water'),
  ('weatherboards', 'cladding'), ('hot water systems', 'boilers'), ('hot water system', 'boiler'), ('gas fitter', 'Gas Safe engineer'),
  ('safety switch', 'RCD'), ('safety switches', 'RCDs'), ('cop the sun', 'take the weather'), ('tin roofs', 'metal roofs'), ('power bills', 'energy bills'), ('paling', 'close-board'),
  ('rego checks', 'MOTs'), ('logbook services', 'full services'), ('rego', 'MOT'), ('renos', 'refurbs'), ('reno', 'refurb'),
  ('aircon', 'air con'), ('pool surrounds', 'pool surrounds'), ('surrounds', 'surrounding areas'), ('surrounding suburbs', 'surrounding towns and villages'), ('suburb', 'area'),
  ('suburbs', 'areas'), ('your suburb', 'your town or postcode'), ('end-of-lease', 'end-of-tenancy'), ('end of lease', 'end of tenancy'),
  ('bond', 'deposit'), ('lounges', 'sofas'), ('lounge', 'sofa'), ('power points', 'sockets'), ('power point', 'socket'),
  ('rangehood', 'cooker hood'), ('benchtops', 'worktops'), ('strata', 'block management'),
  ('ute', 'van'), ('real estate agent', 'estate agent'), ('agent', 'letting agent'), ('agents', 'letting agents'), ('Colorbond', 'steel'),
  ('road base', 'hardcore'), ('bobcats', 'mini diggers'), ('bobcat', 'mini digger'), ('reticulation', 'irrigation'), ('Aussie', 'British'),
  ('tradie', 'tradesperson'), ('tradies', 'tradespeople'), ('sparkies', 'electricians'), ('green waste', 'garden waste'),
  ('alfresco', 'patio'), ('wardrobes & walk-in robes', 'fitted wardrobes'), ('robes', 'wardrobes'), ('laundries', 'utility rooms'),
  ('switchboard', 'consumer unit'), ('switchboards', 'consumer units'), ('blackouts', 'power cuts'), ('mozzies', 'mosquitoes'),
  ('reverse-cycle', 'heat pump'), ('hybrid', 'LVT'), ('termite coordination', 'drainage coordination'), ('verandahs', 'verandas'), ('verandah', 'veranda'), ('council', 'local council'),
])

def S(name, blurb, inc): return {"name": name, "blurb": blurb, "inc": inc}

# Trades that work differently in a market get their own words here, already in that market's spelling.
# Keys: noun, plural, head, sub, services (index -> S(...)), faq (whole list), problems (whole list of (label, service index)).
US_TRADES = {
 "Electrician": dict(plural="electricians", head="Power problems, fixed right.", sub="Licensed electrical work for homes and businesses, from a new outlet to a full panel upgrade.",
  services={0: S("Panel upgrades", "Old fuse boxes and undersized panels replaced with a modern breaker panel.", ["100A to 200A service upgrades", "GFCI and AFCI protection", "Permit and inspection handled"]),
            1: S("Lighting & recessed lights", "Recessed, pendant, landscape and security lighting that looks right and costs less to run.", ["LED recessed light installs", "Pendants and fixtures", "Motion and landscape lights"]),
            2: S("Outlets & wiring", "More outlets where you need them, plus USB, outdoor and dedicated circuits.", ["New and moved outlets", "Outdoor GFCI outlets", "Dedicated circuits for appliances"]),
            3: S("Ceiling fans & EV chargers", "Fans installed and dedicated circuits run for EV chargers and AC.", ["Ceiling fan installs", "Level 2 EV charger circuits", "Bath exhaust fans"]),
            4: S("Troubleshooting & safety checks", "Tripping breakers, flickering lights or a burning smell tracked down and fixed.", ["Troubleshooting and repairs", "Smoke and CO detectors to code", "Home inspection repair lists"])},
  faq=[("Are you licensed?", "Yes. All work is done by a licensed electrician, with permits pulled where the job needs them."),
       ("Do you take emergency calls?", "Call us. If the power is out or something is unsafe, we'll tell you right away when we can get there."),
       ("Can you give an estimate over the phone?", "For smaller jobs we can usually give a price range on the call. Bigger jobs get a free on-site estimate.")],
  problems=[("Power's out", 4), ("Breaker keeps tripping", 4), ("Lights not working", 1), ("Need more outlets", 2)]),
 "Painter": dict(sub="Interior, exterior and cabinet painting with proper prep, clean lines and a tidy job site.",
  services={1: S("Exterior painting", "Siding, trim, decks and doors that stand up to the weather.", ["Power wash and scrape", "Caulking and priming", "Two-coat exterior systems"]),
            2: S("Cabinet painting", "Kitchen and bathroom cabinets refinished for a fraction of the cost of new.", ["Degrease and sand", "Spray-finished doors", "New hardware on request"]),
            4: S("Pre-listing & rental refresh", "A fast, neat refresh before you list or rent.", ["Quick turnaround between tenants", "Neutral color schemes", "Touch-ups and full repaints"])}),
 "Builder and carpenter": dict(noun="general contractor", plural="contractors", sub="Remodels, additions, decks and carpentry, managed from first estimate to final cleanup.",
  services={0: S("Remodels & additions", "More room and a better layout without moving.", ["Design and permit help", "Structural work and framing", "One point of contact start to finish"]),
            1: S("Kitchen & bathroom remodels", "The two rooms that add the most value, done properly.", ["Full demo and rebuild", "Waterproofing done right", "Coordinated trades"]),
            2: S("Decks, porches & patios", "Outdoor living built to handle the weather.", ["Wood and composite decks", "Covered porches and pergolas", "Stairs and railings"])},
  faq=[("Do you pull permits?", "Yes. We'll tell you what needs a permit and handle the paperwork with your city or county."),
       ("Can you work while we live in the house?", "Usually, yes. We plan the stages so you keep a working home."),
       ("How do estimates work?", "We visit, measure and give you a written, itemized estimate.")]),
 "Plumber": dict(sub="Licensed plumbing for clogged drains, water heaters, gas lines and everyday repairs.",
  services={0: S("Drain cleaning", "Toilets, sinks and sewer lines cleared fast, and the cause found.", ["Hydro jetting", "Sewer camera inspection", "Root removal and pipe lining"]),
            1: S("Water heaters", "Repairs and replacements for tank, tankless and heat pump water heaters.", ["Same-day replacement where possible", "Tank and tankless", "Old unit hauled away"]),
            2: S("Leaky faucets & pipes", "Small drips fixed before they turn into big water bills.", ["Faucets, toilets and valves", "Burst and leaking pipes", "Water pressure problems"]),
            3: S("Gas lines", "Licensed gas work for ranges, dryers, fireplaces and water heaters.", ["Appliance hookups", "Gas leak detection", "Permits and inspections"])},
  problems=[("Clogged drain or toilet", 0), ("No hot water", 1), ("Burst or leaking pipe", 2), ("Dripping faucet", 2)]),
 "Cabinet maker": dict(noun="cabinet maker", plural="cabinet makers", head="Cabinetry made to fit your home.",
  services={1: S("Closets & built-ins", "Walk-in and reach-in closets fitted to the inch.", ["Custom closet systems", "Built-in shelving", "Mudroom lockers"]),
            3: S("Laundry rooms & storage", "Laundry, garage and pantry storage that works.", ["Laundry room cabinets", "Pantry pull-outs", "Garage cabinets"])}),
 "Landscaping": dict(sub="Landscape design, sod, hardscaping and irrigation, built for the way you use your yard.",
  services={1: S("Sod & lawns", "New lawns laid on properly prepared soil.", ["Soil prep and grading", "Sod installation", "Seeding and overseeding"]),
            2: S("Hardscaping & retaining walls", "Patios, walkways and walls that hold up.", ["Paver patios and walkways", "Block and stone retaining walls", "Steps and edging"]),
            3: S("Irrigation & sprinklers", "Water where it's needed, on a timer.", ["Sprinkler system installs", "Smart controllers", "Repairs and winterizing"]),
            4: S("Yard cleanups & maintenance", "Overgrown yards brought back under control.", ["Shrub trimming and pruning", "Mulching and weeding", "Yard waste hauled away"])},
  faq=[("Do you do small jobs?", "Yes, from a single flower bed to a full backyard."), ("Can you help with design?", "We can plan the space with you and suggest plants that suit your area."),
       ("When's the best time to lay sod?", "Spring and fall are best in most places. We'll advise on timing for your area.")]),
 "Roofing": dict(sub="Roof repairs, replacements, gutters and storm damage for shingle, metal and tile roofs.",
  services={0: S("Roof repairs & leaks", "Leaks found and fixed before they damage ceilings.", ["Leak detection", "Missing and damaged shingle replacement", "Flashing and boot repairs"]),
            1: S("Roof replacement", "Tear-off and new roof with a manufacturer warranty.", ["Full tear-off", "Ice and water shield and underlayment", "Architectural shingles"]),
            2: S("Metal roofing", "Standing seam and metal panel roofs built to last decades.", ["Standing seam installs", "Insulation and ventilation", "Ridge vents"]),
            4: S("Storm & hail damage", "Fast repairs and insurance help after a storm.", ["Emergency tarping", "Insurance claim photos and reports", "Make-safe repairs"])}),
 "Mechanic": dict(noun="auto repair shop", plural="mechanics", head="Honest auto repair. Fair prices.", sub="Scheduled maintenance, repairs and diagnostics, explained in plain English.",
  services={0: S("Scheduled maintenance", "Keeps your warranty intact without the dealer price.", ["Factory schedule followed", "OEM-spec parts and oils", "Records kept for your warranty"]),
            3: S("State inspections & pre-purchase checks", "Know what you're buying before you hand over money.", ["Pre-purchase inspections", "State safety and emissions inspections", "Written report"]),
            4: S("Tires, batteries & AC", "The everyday jobs that keep you moving.", ["Batteries tested and replaced", "Tire mounting and balancing", "Car AC recharge"])},
  faq=[("Will servicing with you void my warranty?", "No. We follow the manufacturer's schedule and keep records of every service."),
       ("Do you call before doing extra work?", "Always. Nothing extra is done without your OK."), ("How long will my car be in?", "Most services are done the same day.")]),
 "Bathroom and tiling": dict(noun="tile contractor", plural="tile setters"),
 "Concreter": dict(noun="concrete contractor", plural="concrete contractors",
  services={1: S("Slabs & foundations", "Slabs poured to engineer's specs.", ["Layout and forms", "Rebar and vapor barrier", "Pump and pour"])}),
 "Cleaner": dict(noun="house cleaner", plural="house cleaners", sub="Recurring, deep and move-out cleaning by a team that shows up and does it right.",
  services={0: S("Recurring house cleaning", "Weekly or every-other-week cleans that keep on top of it.", ["Same cleaner each visit where possible", "Kitchens, bathrooms and floors", "Flexible schedule"]),
            1: S("Move-out cleaning", "The clean that gets your security deposit back.", ["Landlord checklist followed", "Oven, windows and walls", "Re-clean if the landlord asks"])}),
 "Handyman and maintenance": dict(head="That to-do list? Done.", services={1: S("Furniture assembly & installs", "Furniture, shelving, TVs and blinds put up properly.", ["Furniture assembly", "TV wall mounting", "Shelves, blinds and curtains"]),
            2: S("Rental & pre-listing repairs", "Getting a property ready for tenants or buyers.", ["Move-out repairs", "Quick turnaround", "Photos of completed work"])}),
 "Fencing": dict(noun="fence company", plural="fence installers", sub="Wood, vinyl, chain link and aluminum fencing, plus gates.",
  services={0: S("Vinyl fencing", "Low-maintenance privacy fencing that never needs paint.", ["Old fence removal", "Posts set in concrete", "Neighbor-friendly finished side"]),
            1: S("Wood privacy fencing", "Cedar and pressure-treated privacy and picket fences.", ["Cedar and pressure-treated pine", "Board-on-board privacy", "Picket and split rail"]),
            2: S("Aluminum & pool fencing", "Ornamental aluminum and code-compliant pool fencing.", ["Ornamental aluminum", "Pool fencing to code", "Self-closing gates"])},
  faq=[("Do you handle permits and property lines?", "We'll tell you what your city requires and work from your survey or property markers."),
       ("Do you remove the old fence?", "Yes, removal and haul-away can be included in the estimate."), ("Do you build pool fencing to code?", "Yes, built to your local pool barrier code.")]),
 "Air conditioning": dict(noun="HVAC company", plural="HVAC techs", head="Cool in summer. Warm in winter.", sub="AC, heat pumps and furnaces installed, tuned up and repaired.",
  services={0: S("AC installation", "The right size system for your home, installed cleanly.", ["Load calculation for your home", "Central AC and ductless mini-splits", "Old unit removal"]),
            1: S("Ductwork & zoning", "Even comfort in every room.", ["Duct design and sealing", "Zoning and smart thermostats", "Returns and vents"]),
            2: S("Tune-ups & maintenance", "Cleaner air and lower energy bills.", ["Coil and filter cleaning", "Refrigerant check", "Condensate line flush"]),
            4: S("Furnaces & heat pumps", "Heating that's ready before the first cold snap.", ["Furnace repair and replacement", "Heat pump installs", "Advice on running costs"])},
  faq=[("What size system do I need?", "It depends on your home's size, insulation and windows. We'll do a load calculation and recommend the right size."),
       ("How often should my system be serviced?", "Once a year for AC and once for heating keeps it efficient and stops small problems getting bigger."),
       ("Are your techs certified?", "Refrigerant work is done by EPA 608 certified technicians.")],
  problems=[("AC not cooling", 3), ("Due for a tune-up", 2), ("Want a new system", 0), ("Heat not working", 4)]),
 "Pressure cleaning": dict(noun="pressure washing company", plural="pressure washing pros", sub="Pressure and soft washing for driveways, siding, roofs and decks."),
 "Lawn and garden": dict(noun="lawn care company", plural="lawn care pros", head="A great-looking yard without lifting a finger.", sub="Mowing, edging, trimming and yard care on a schedule that suits you.",
  services={2: S("Yard cleanups", "Overgrown yards brought back.", ["Weeding", "Mulching", "Leaf and debris removal"]),
            3: S("Lawn treatments", "Healthier, greener lawns.", ["Fertilizing", "Weed control", "Aeration and overseeding"]),
            4: S("HOA & rental properties", "Reliable maintenance for property managers and owners.", ["Scheduled visits", "Photos after each visit", "Invoices to property managers"])},
  faq=[("How often should my lawn be mowed?", "Weekly in the growing season, less in late fall."), ("Do you haul away clippings?", "Yes, clippings and yard waste can be removed."),
       ("Do you look after rentals and HOAs?", "Yes, we work with landlords, HOAs and property managers.")]),
 "Sheds": dict(noun="shed and garage builder", plural="shed builders", sub="Sheds, detached garages, carports and patio covers, built to last.",
  services={3: S("Patio covers & porches", "Outdoor living under cover.", ["Flat and gable patio covers", "Insulated roof panels", "Lighting and fans"]),
            4: S("Permits & foundations", "The paperwork and groundwork handled.", ["Permit help", "Slab and footings", "Engineered plans"])},
  faq=[("Do I need a permit?", "It depends on size and your city or county. We'll tell you what applies."), ("Do you pour the slab?", "We can handle the slab or footings as part of the job."),
       ("How long does an install take?", "Most sheds go up in a few days once the slab is ready.")]),
 "Removalist": dict(noun="moving company", plural="movers", sub="Local and long-distance moves, packing and storage.",
  services={0: S("Local moves", "Houses and apartments moved with care.", ["Furniture wrapped", "Beds taken apart and put back together", "Careful loading"])},
  faq=[("How is the price worked out?", "Most local moves are by the hour. We'll give you an estimate based on your inventory."),
       ("Are my things covered?", "Ask us about valuation coverage when you book."), ("How far ahead should I book?", "As early as you can, especially at the end of the month and in summer.")]),
 "Pest control": dict(noun="pest control company", plural="exterminators",
  services={4: S("Wasps, bees & wildlife", "Nests removed and critters kept out.", ["Wasp and hornet nest removal", "Bird proofing", "Raccoon and squirrel exclusion"])}),
 "Flooring and coatings": dict(services={2: S("Hardwood & LVP flooring", "Warm, durable floors laid flat.", ["Subfloor prep", "Luxury vinyl plank and laminate", "Baseboards and trim"])}),
 "Plastering and rendering": dict(noun="drywall contractor", plural="drywall contractors", head="Smooth walls. Sharp corners.", sub="Drywall, ceilings, patching and stucco for new builds and remodels.",
  services={0: S("Drywall installation", "Walls and ceilings for new builds and remodels.", ["Hang, tape and finish", "Level 4 and 5 finishes", "Soffits and bulkheads"]),
            2: S("Ceilings & popcorn removal", "Ceiling repairs and smooth finishes.", ["Popcorn ceiling removal", "Sagging ceiling repairs", "Texture matching"]),
            3: S("Stucco", "Traditional and synthetic stucco.", ["Stucco repairs", "New stucco", "Texture coats"])}),
 "Earthmoving": dict(noun="excavation contractor", plural="excavation contractors", head="Site work done right from the ground up.", sub="Excavation, grading, trenching and equipment with an operator.",
  services={4: S("Equipment with operator", "Excavators and skid steers by the hour.", ["Excavator with operator", "Skid steer with operator", "Dump truck hauling"])}),
 "Tree services": dict(noun="tree service", plural="arborists", sub="Tree removal, trimming, stump grinding and storm cleanup for homes, farms and HOAs.",
  faq=[("Do I need a permit to remove a tree?", "It depends on your city and the tree. We can tell you what usually applies and help with the paperwork."),
       ("Can you get to trees in a tight backyard?", "Yes. Trees can be climbed and taken down in small sections without heavy equipment."),
       ("What happens to the wood?", "We can chip it, cut it into firewood or haul it all away. Just tell us what you'd like.")]),
 "Locksmith": dict(services={0: S("Lockouts", "House, car and business lockouts opened without the damage.", ["Home and apartment lockouts", "Car lockouts", "Business lockouts"])}),
 "Solar": dict(services={4: S("EV chargers", "Home car chargers, wired to work with your solar.", ["Charger supply and install", "Solar-aware charging", "Panel capacity checks"])}),
 "Carpet cleaning": dict(services={2: S("Rugs & upholstery", "Sofas, chairs, mattresses and rugs cleaned on site.", ["Fabric sofas", "Mattresses", "Rugs"]),
            3: S("Move-out carpet cleaning", "The carpet clean landlords ask for at move-out.", ["Landlord-ready finish", "Receipt for your landlord", "Quick turnaround"])}),
 "Paving and driveways": dict(noun="paving contractor", plural="paving contractors", sub="Paver driveways, walkways, patios and pool decks, laid on a solid base.",
  services={1: S("Walkways & patios", "Walkways, courtyards and entertaining areas.", ["Brick and concrete pavers", "Natural stone", "Steps and edging"]),
            2: S("Pool decks", "Non-slip, cool-underfoot pavers around the pool.", ["Pool coping", "Non-slip finishes", "Drainage"])}),
 "Rubbish removal": dict(noun="junk removal company", plural="junk haulers", head="Junk gone. Today.", sub="Junk removal and cleanouts for homes, garages, yards and job sites.",
  services={0: S("Home cleanouts", "Whole homes and rooms cleared, ready to sell or rent.", ["Full house cleanouts", "Estate cleanouts", "Swept clean"]),
            2: S("Garage & shed cleanouts", "Back to a garage you can park in.", ["Sorting and loading", "Recycling where possible", "Swept clean"]),
            3: S("Construction debris", "Remodel and job site debris hauled away.", ["Drywall, lumber and tile", "Job site cleanups", "Same-day pickup"])}),
 "Glazier": dict(noun="glass company", plural="glaziers",
  services={1: S("Shower doors", "Frameless and semi-frameless shower doors, measured and fitted.", ["Frameless glass", "Custom sizes", "Hardware options"]),
            2: S("Backsplashes", "Glass backsplashes in any color.", ["Color-backed glass", "Cutouts for outlets", "Easy-clean finish"])},
  problems=[("Broken window", 0), ("Cracked glass door", 0), ("New shower door", 1), ("New mirror", 3)]),
 "Pools": dict(noun="pool service company", plural="pool techs"),
}

UK_TRADES = {
 "Electrician": dict(plural="electricians", sub="Qualified electrical work for homes and businesses, from a new socket to a full consumer unit upgrade.",
  services={0: S("Consumer unit upgrades", "Old fuse boxes swapped for a modern consumer unit with RCD protection.", ["Fuse box replacement", "RCBO and surge protection", "Electrical Installation Certificate"]),
            2: S("Sockets & data", "Extra sockets where you need them, plus USB, outdoor and data points.", ["New and moved sockets", "Outdoor weatherproof sockets", "TV and data points"]),
            3: S("EICRs & landlord certificates", "Electrical safety reports for landlords, buyers and homeowners.", ["EICR testing", "Landlord safety certificates", "Remedial work quoted"]),
            4: S("Fault finding & rewires", "Tripping power, flickering lights or a burning smell tracked down and fixed.", ["Fault finding and repairs", "Smoke and heat alarms", "Full and part rewires"])},
  faq=[("Are you registered?", "Yes. Work is carried out by a qualified electrician and notified under Part P, with certificates provided."),
       ("Do you take emergency call-outs?", "Ring us. If the power is off or something is unsafe, we'll tell you straight away when we can get there."),
       ("Can you give a quote over the phone?", "For smaller jobs we can usually give a price range on the call. Bigger jobs get a free quote on site.")],
  problems=[("Power's off", 4), ("RCD keeps tripping", 4), ("Lights not working", 1), ("Need an EICR", 3)]),
 "Painter": dict(noun="painter and decorator", plural="decorators", head="A finish you'll notice every day.", sub="Interior and exterior painting, decorating and wallpapering, with proper prep and a tidy job.",
  services={1: S("Exterior painting", "Masonry, render, windows, doors and fascias that stand up to the British weather.", ["Wash down and scrape", "Filling and priming", "Masonry paint systems"]),
            2: S("Wallpapering", "Feature walls and full rooms papered with clean joins.", ["Stripping old paper", "Lining paper", "Pattern matching"]),
            4: S("Pre-sale & rental refresh", "A fast, neat refresh before you sell or let.", ["Quick turnaround between tenants", "Neutral colour schemes", "Touch-ups and full repaints"])}),
 "Builder and carpenter": dict(sub="Extensions, loft conversions, renovations and carpentry, managed from first quote to final clean.",
  services={0: S("Extensions & loft conversions", "More room without moving house.", ["Planning and building regs help", "Structural work and steels", "One point of contact start to finish"]),
            2: S("Decking, garden rooms & porches", "Outdoor and garden spaces built to handle the weather.", ["Timber and composite decking", "Garden rooms", "Porches and canopies"])},
  faq=[("Do you handle planning and building regs?", "We'll tell you what needs planning permission or building regs sign-off and work with your architect and building control."),
       ("Can you work while we live in the house?", "Usually, yes. We plan the stages so you keep a working home."),
       ("How do quotes work?", "We visit, measure and give you a written, itemised quote.")]),
 "Plumber": dict(noun="plumbing and heating engineer", plural="heating engineers", head="Leaks fixed. Heating sorted. No mess.",
  sub="Gas Safe boiler work, central heating, leaks and blocked drains for homes and landlords.",
  services={0: S("Boiler repairs & servicing", "Boilers fixed, serviced and kept safe.", ["Annual boiler service", "Breakdown repairs", "Landlord gas safety certificates"]),
            1: S("New boilers", "Combi, system and heat-only boilers fitted and registered.", ["Combi swaps and conversions", "Manufacturer warranty registration", "Old boiler removed"]),
            3: S("Central heating & radiators", "Warm rooms and radiators that actually heat up.", ["Radiator installs and moves", "Powerflushing", "Smart thermostats and TRVs"]),
            4: S("Bathroom plumbing & blocked drains", "Bathroom fit-outs and drains cleared fast.", ["Bathroom and kitchen plumbing", "Blocked sinks, toilets and drains", "Outside taps"])},
  faq=[("Are you Gas Safe registered?", "Yes. All gas work is done by a Gas Safe registered engineer. Ask to see the ID card on the day."),
       ("Do you do emergency call-outs?", "Ring us. If you've got no heating, no hot water or a leak, we'll tell you straight away when we can get there."),
       ("Do you do landlord gas safety certificates?", "Yes, with reminders when the next one is due.")],
  problems=[("No heating or hot water", 0), ("Boiler losing pressure", 0), ("Burst or leaking pipe", 2), ("Blocked drain or toilet", 4)]),
 "Cabinet maker": dict(noun="joiner", plural="joiners",
  services={1: S("Fitted wardrobes", "Wardrobes built to fit awkward alcoves and loft rooms.", ["Alcove and under-eaves units", "Sliding and hinged doors", "Internal fit-outs"]),
            3: S("Utility rooms & storage", "Utility, boot room and understairs storage that works.", ["Utility room units", "Understairs storage", "Boot rooms"])}),
 "Landscaping": dict(services={1: S("Turfing & lawns", "New lawns laid on properly prepared ground.", ["Ground prep and levelling", "Rolled turf", "Seeding"]),
            2: S("Patios & retaining walls", "Patios, paths and walls that hold up.", ["Porcelain and sandstone patios", "Sleeper and block walls", "Steps and edging"])}),
 "Roofing": dict(sub="Roof repairs, re-roofs, flat roofs, chimneys and guttering for slate and tile roofs.",
  services={0: S("Roof repairs & leaks", "Leaks found and fixed before they damage ceilings.", ["Leak tracing", "Slipped and broken slates and tiles", "Flashing and leadwork"]),
            1: S("Re-roofing", "Slate and tile roofs stripped and relaid.", ["Strip and re-felt", "Natural slate and concrete tiles", "Dry ridge and verge"]),
            2: S("Flat roofs", "Flat roofs that stay watertight.", ["EPDM rubber roofs", "GRP fibreglass roofs", "Torch-on felt"]),
            3: S("Fascias, soffits & guttering", "New uPVC roofline and gutters that actually drain.", ["uPVC fascias and soffits", "Gutter replacement", "Downpipe repairs"]),
            4: S("Chimneys & storm damage", "Chimney repairs and fast fixes after a storm.", ["Repointing and flaunching", "Emergency make-safe", "Insurance reports"])},
  faq=[("Do you give free roof surveys?", "We'll survey the roof and show you photos of what we find before quoting."),
       ("Can you help with an insurance claim?", "Yes, we can provide reports and quotes for your insurer."), ("How long does a re-roof take?", "Usually one to two weeks, depending on the size of the roof and the weather.")],
  problems=[("Roof is leaking", 0), ("Slipped tiles or slates", 0), ("Gutters overflowing", 3), ("Flat roof needs work", 2)]),
 "Mechanic": dict(noun="garage", plural="mechanics", head="Honest servicing. Fair prices.", sub="Servicing, MOTs, repairs and diagnostics, explained in plain English.",
  services={0: S("Servicing", "Keeps your warranty intact without the main dealer price.", ["Manufacturer schedule followed", "OE-quality parts and oils", "Service history stamped"]),
            3: S("MOTs & pre-purchase checks", "MOT testing and repairs, and checks before you buy.", ["MOT testing", "MOT failure repairs", "Pre-purchase inspections"]),
            4: S("Tyres, batteries & air con", "The everyday jobs that keep you moving.", ["Batteries tested and replaced", "Tyre fitting", "Air con regas"])},
  faq=[("Will servicing with you void my warranty?", "No. Under block exemption rules we can service your car and stamp the book without affecting the warranty."),
       ("Do you call before doing extra work?", "Always. Nothing extra is done without your OK."), ("How long will my car be in?", "Most services and MOTs are done the same day.")]),
 "Cleaner": dict(sub="Regular, deep and end-of-tenancy cleaning by a team that turns up and does it right.",
  services={1: S("End-of-tenancy cleaning", "The clean that gets your deposit back.", ["Inventory checklist followed", "Oven, windows and walls", "Re-clean if the letting agent asks"])}),
 "Fencing": dict(sub="Close-board, panel, picket and metal fencing, plus gates.",
  services={0: S("Close-board fencing", "Strong, private fencing that lasts.", ["Old fence removal", "Concrete or timber posts", "Gravel boards"]),
            1: S("Panel & picket fencing", "Lap, slatted and picket fences in timber.", ["Pressure-treated timber", "Slatted and hit-and-miss", "Picket fencing"]),
            2: S("Metal & composite fencing", "Low-maintenance metal and composite fencing.", ["Composite panels", "Metal railings", "Security fencing"])},
  faq=[("Do you deal with the neighbour?", "We can quote both owners and split the invoice if you like."), ("Do you remove the old fence?", "Yes, removal and disposal can be included in the quote."),
       ("Do I need planning permission?", "Not usually for fences under 2 metres, or 1 metre next to a road. We'll check for you.")]),
 "Air conditioning": dict(noun="air conditioning engineer", plural="air con engineers", sub="Air conditioning and heat pumps supplied, installed, serviced and repaired.",
  services={0: S("Air con installs", "The right size unit for the room, installed neatly.", ["Sizing for your room", "Wall-mounted split units", "Old unit removal"]),
            1: S("Multi-room systems", "Comfort in every room from one outdoor unit.", ["Multi-split systems", "Zoning and controllers", "Neat pipe runs"]),
            4: S("Heat pumps", "Air source heat pumps for low-carbon heating.", ["Air source heat pumps", "Boiler Upgrade Scheme advice", "Running cost advice"])},
  faq=[("What size system do I need?", "It depends on the room, insulation and sun. We'll measure up and recommend the right size."),
       ("How often should air con be serviced?", "Once a year keeps it efficient and stops small problems getting bigger."),
       ("Are you F-Gas certified?", "Yes. Refrigerant work is done by F-Gas certified engineers.")],
  problems=[("Air con not cooling", 3), ("Due for a service", 2), ("Want a new unit", 0), ("Heat pump not working", 4)]),
 "Pressure cleaning": dict(noun="pressure washing company", plural="pressure washers", sub="Pressure and soft washing for driveways, patios, walls and roofs."),
 "Car detailing": dict(noun="car valeter", plural="valeters", sub="Interior and exterior valeting, detailing, paint correction and protection.",
  services={0: S("Full valet", "Inside and out, top to bottom.", ["Hand wash and decontamination", "Interior hoover and wipe-down", "Tyres and trims dressed"])}),
 "Lawn and garden": dict(noun="gardener", plural="gardeners", head="A tidy garden without lifting a finger.",
  services={4: S("Lettings & communal gardens", "Reliable maintenance for letting agents and managing agents.", ["Scheduled visits", "Photos after each visit", "Invoices to agents"])},
  faq=[("How often should my lawn be mowed?", "Every week or two from spring to autumn, less in winter."), ("Do you take the garden waste?", "Yes, clippings and garden waste can be removed."),
       ("Do you look after rentals?", "Yes, we work with landlords and letting agents.")]),
 "Sheds": dict(noun="garden building specialist", plural="garden building installers", head="Sheds, garages and garden rooms built to last.", sub="Supply and install of sheds, garages, carports and garden rooms.",
  services={3: S("Garden rooms & verandas", "An office, gym or studio at the end of the garden.", ["Insulated garden rooms", "Verandas and canopies", "Lighting and power"]),
            4: S("Planning & bases", "The paperwork and groundwork handled.", ["Permitted development advice", "Concrete and paved bases", "Building regs where needed"])},
  faq=[("Do I need planning permission?", "Most garden buildings are permitted development, but height and position matter. We'll tell you what applies."),
       ("Do you lay the base?", "We can lay the concrete or paved base as part of the job."), ("How long does an install take?", "Most go up in a day or two once the base is ready.")]),
 "Removalist": dict(noun="removals company", plural="removal teams", sub="Local and nationwide removals, packing and storage.",
  services={0: S("House removals", "Houses and flats moved with care.", ["Furniture wrapped", "Beds dismantled and rebuilt", "Careful loading"])},
  faq=[("How is the price worked out?", "We'll give you a fixed quote based on your inventory and access."), ("Are my things insured?", "Ask us about goods-in-transit cover when you book."),
       ("How far ahead should I book?", "As early as you can, especially for Fridays and the end of the month.")]),
 "Pest control": dict(sub="Rats, mice, wasps, insects and birds dealt with safely, for homes and businesses.",
  services={0: S("General pest control", "Ants, cockroaches, fleas and bed bugs, inside and out.", ["Internal and external treatment", "Pet and family safe options", "Follow-up visits"]),
            1: S("Rats & mice", "Rodents removed and kept out.", ["Baiting and trapping", "Proofing entry points", "Follow-up visits"]),
            2: S("Wasp nests", "Nests treated fast and safely.", ["Same-day wasp nest treatment", "Hard-to-reach nests", "Advice on keeping them away"]),
            3: S("Bed bugs & insects", "Bed bugs, moths and fleas treated properly.", ["Heat and spray treatments", "Moth treatments", "Flea treatments"]),
            4: S("Birds & squirrels", "Pigeon proofing and squirrel control.", ["Pigeon netting and spikes", "Squirrel control", "Solar panel bird proofing"])},
  faq=[("Is the treatment safe for kids and pets?", "We'll explain the products and how long to keep everyone out."), ("How fast can you come out?", "Ring us and we'll give you the soonest time we can."),
       ("Do I need to leave the house?", "For most treatments, only for a short time.")],
  problems=[("Rats or mice", 1), ("Wasp nest", 2), ("Bed bugs", 3), ("Pigeons", 4)]),
 "Flooring and coatings": dict(services={2: S("Wood & LVT flooring", "Warm, durable floors laid flat.", ["Subfloor prep", "LVT and laminate", "Skirting and trims"])}),
 "Plastering and rendering": dict(sub="Skimming, plasterboard, coving, patching and rendering for new builds and renovations.",
  services={0: S("Skimming & plasterboard", "Smooth walls and ceilings for new builds and renovations.", ["Skimming over old plaster", "Plasterboard and dot-and-dab", "Bonding and patching"]),
            2: S("Ceilings & coving", "Coving and ceiling repairs.", ["Coving", "Ceiling replacement", "Artex covering"])}),
 "Earthmoving": dict(noun="groundworks contractor", plural="groundworkers", head="Groundworks done right from the start.", sub="Excavation, foundations, drainage and plant hire with operator.",
  services={1: S("Drainage & trenching", "For drainage, water and power.", ["Drainage runs and soakaways", "Service trenches", "Backfilling"]),
            2: S("Foundations & driveways", "Footings and driveway bases.", ["Footings and foundations", "Type 1 sub-base", "Levelling"]),
            4: S("Plant hire with operator", "Diggers and dumpers by the hour or day.", ["Mini digger with operator", "Dumper hire", "Grab lorry and muck away"])}),
 "Tree services": dict(noun="tree surgeon", plural="tree surgeons", sub="Tree felling, pruning, stump grinding and storm clean-up for homes, farms and estates.",
  faq=[("Do I need permission to work on a tree?", "If the tree has a Tree Preservation Order or you're in a conservation area, yes. We'll check and handle the application."),
       ("Can you get to trees in a tight garden?", "Yes. Trees can be climbed and taken down in small sections without heavy machinery."),
       ("What happens to the wood?", "We can chip it, cut it into logs or take it all away. Just tell us what you'd like.")]),
 "Locksmith": dict(services={0: S("Lockouts", "House, car and business lockouts opened without the damage.", ["Home and flat lockouts", "Car lockouts", "Business lockouts"]),
            3: S("Security upgrades", "British Standard locks, uPVC door locks and window locks.", ["BS3621 locks for insurance", "Anti-snap cylinders", "Window and patio door locks"])}),
 "Solar": dict(sub="Solar panels, batteries, inverters and EV chargers for homes, farms and businesses.",
  services={4: S("EV chargers", "Home car chargers, wired to work with your solar.", ["Charger supply and install", "Solar-aware charging", "Consumer unit checks"])},
  faq=[("How big a system do I need?", "It depends on your bills and roof space. We'll look at both and recommend a size."),
       ("Can I sell spare power back?", "Yes, through the Smart Export Guarantee. We'll handle the paperwork your supplier needs."),
       ("Can you fix a system someone else installed?", "Usually, yes. We'll check it over and tell you what's wrong.")]),
 "Paving and driveways": dict(noun="driveway specialist", plural="driveway specialists", sub="Block paving, resin, tarmac and patios, laid on a solid base.",
  services={0: S("Block paving & resin driveways", "Driveways that drain properly and look smart.", ["Excavation and sub-base", "Block paving and resin bound", "Permeable options"])}),
 "Rubbish removal": dict(noun="rubbish clearance company", plural="waste clearance teams", sub="House, garden and builders' waste cleared, with no skip needed.",
  services={0: S("House clearances", "Whole houses and rooms cleared, ready to sell or let.", ["Full house clearances", "Probate clearances", "Swept clean"])}),
 "Glazier": dict(services={4: S("Double glazing", "Misted units replaced and windows upgraded.", ["Misted unit replacement", "uPVC and aluminium windows", "Door glass"])},
  problems=[("Broken window", 0), ("Misted double glazing", 4), ("New shower screen", 1), ("New mirror", 3)]),
}

# Licence, registration or certification a customer looks for, by trade. '*' is the fallback.
# The label goes in front of the number on the site (e.g. "Gas Safe reg. 123456"). AU keeps gen.lic_label().
LIC = {
  'US': {'*': 'License #', 'Air conditioning': 'License #', 'Pest control': 'License #'},
  'UK': {'*': 'Reg. no.', 'Plumber': 'Gas Safe reg.', 'Electrician': 'NICEIC reg.', 'Air conditioning': 'F-Gas cert.', 'Solar': 'MCS cert.'},
}
US_STATE_LIC = {'CA': 'CSLB Lic. #', 'AZ': 'ROC #', 'NV': 'NV Lic. #', 'OR': 'CCB #', 'WA': 'WA Contractor #', 'FL': 'FL Lic. #', 'TX': 'TX Lic. #',
                'NC': 'NC Lic. #', 'LA': 'LA Lic. #', 'UT': 'UT Lic. #'}
# Trades where the site leaves room for a licence or registration number (and shows the placeholder on a preview).
LIC_TRADES = {
  'US': ['Electrician', 'Plumber', 'Air conditioning', 'Builder and carpenter', 'Roofing', 'Pest control', 'Solar', 'Pools'],
  'UK': ['Electrician', 'Plumber', 'Air conditioning', 'Solar'],
}

MARKETS = {
  'AU': dict(name='Australia', lang='en-AU', country='AU', cc='61', cur='AUD', sym='$', region='State', town='Suburb or town', pc='Postcode', abn=True, area='Suburb', licno='Licence no.', licd='Licensed',),
  'US': dict(name='United States', lang='en-US', country='US', cc='1', cur='USD', sym='$', region='State', town='City or town', pc='ZIP code', abn=False, area='City or ZIP', licno='License #', licd='Licensed',),
  'UK': dict(name='United Kingdom', lang='en-GB', country='GB', cc='44', cur='GBP', sym='£', region='County', town='Town or city', pc='Postcode', abn=False, area='Town or postcode', licno='Reg. no.', licd='Registered',),
}
WORDS = {'AU': [], 'US': US_WORDS, 'UK': UK_WORDS}
OVERRIDES = {'AU': {}, 'US': US_TRADES, 'UK': UK_TRADES}
from voice import apply_markets as _mv   # their wording, in a local contractor's voice (voice.py)
_mv(OVERRIDES)

# A word pattern per market; JS uses the same source (exported by export_packs.py).
PAT = {m: (r'\b(' + '|'.join(a for a, _ in w) + r')\b') if w else '' for m, w in WORDS.items()}
_RX = {m: re.compile(p, re.I) for m, p in PAT.items() if p}
_MAP = {m: {a: b for a, b in w} for m, w in WORDS.items()}

def loc(s, m):
    """The market's words in s, keeping capitals: 'Colour' -> 'Color', 'AIRCON' -> 'AC'."""
    if m not in _RX or not s: return s
    mp = _MAP[m]
    def r(x):
        w = x.group(0); t = mp[w.lower()]
        if m == 'US' and w == 'Reno': return w   # the city in Nevada, not a renovation
        if len(w) > 1 and re.search('[A-Za-z]', w) and w == w.upper(): return t.upper()
        if w[:1] != w[:1].lower(): return t[:1].upper() + t[1:]
        return t
    return _RX[m].sub(r, s)

def mpack(key, m, trades):
    """The trade pack for market m: word swaps first, then the market's own services and wording."""
    pk = copy.deepcopy(trades[key])
    if m == 'AU' or m not in MARKETS: return pk
    L = lambda s: loc(s, m)
    for f in ('noun', 'plural', 'head', 'sub'): pk[f] = L(pk[f])
    pk['services'] = [dict(s, name=L(s['name']), blurb=L(s['blurb']), inc=[L(x) for x in s['inc']]) for s in pk['services']]
    pk['faq'] = [(L(q), L(a)) for q, a in pk['faq']]
    o = OVERRIDES[m].get(key, {})
    for f in ('noun', 'plural', 'head', 'sub', 'faq'):
        if f in o: pk[f] = copy.deepcopy(o[f])
    for i, s in (o.get('services') or {}).items(): pk['services'][int(i)] = dict(pk['services'][int(i)], **copy.deepcopy(s))
    return pk

def mproblems(key, m, problems):
    o = OVERRIDES.get(m, {}).get(key, {})
    if 'problems' in o: return [tuple(p) for p in o['problems']]
    return [(loc(lab, m), si) for lab, si in problems.get(key, [])]

def market_of(lead):
    """'AU', 'US' or 'UK' for a lead: its Market/Country if given, else from the state or county and the phone number. Default AU."""
    v = str(lead.get('Market') or lead.get('Country') or '').strip().lower()
    if v in ('au', 'aus', 'australia'): return 'AU'
    if v in ('us', 'usa', 'united states', 'united states of america', 'america'): return 'US'
    if v in ('uk', 'gb', 'gbr', 'united kingdom', 'great britain', 'britain', 'england', 'scotland', 'wales', 'northern ireland'): return 'UK'
    st = ' '.join(str(lead.get('State') or '').split())
    raw = str(lead.get('Phone') or '').strip()
    d = re.sub(r'\D', '', raw)
    if raw.startswith('+'):
        if d.startswith('61'): return 'AU'
        if d.startswith('44'): return 'UK'
        if d.startswith('1'): return 'US'
    by_phone = ''
    if len(d) == 11 and d[:2] in ('01', '02', '03', '07'): by_phone = 'UK'
    elif len(d) == 10 and d[0] == '0': by_phone = 'AU'
    elif (len(d) == 10 and d[0] in '23456789') or (len(d) == 11 and d[0] == '1'): by_phone = 'US'
    su, sl = st.upper(), st.lower()
    if su == 'WA': return by_phone or 'AU'
    if su in AU_STATES: return 'AU'
    if sl in UK_PLACES: return 'UK'
    if su in US_STATES or sl in [n.lower() for n in US_STATES.values()]: return 'US'
    return by_phone or 'AU'

def tel(p, m):
    """tel: link number in international form."""
    d = re.sub(r'\D', '', str(p))
    if str(p).strip().startswith('+'): return '+' + d
    cc = MARKETS[m]['cc']
    if m == 'AU' and re.match(r'1[38]', d): return d   # 13, 1300 and 1800 numbers have no international form
    if m == 'US': return '+' + d if (len(d) == 11 and d[0] == '1') else '+1' + d
    return '+' + cc + d[1:] if d.startswith('0') else '+' + d

def lic_label(key, state, m):
    if m == 'US':
        st = state.strip().upper()
        return US_STATE_LIC.get(st) or LIC['US'].get(key) or LIC['US']['*']
    return LIC[m].get(key) or LIC[m]['*']
