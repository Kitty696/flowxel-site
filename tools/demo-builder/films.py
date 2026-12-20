"""Video per trade for the cinematic demos (hero loop + scroll film frames).
Every trade has its own clip, made for Flowxel in Higgsfield (Kling 4.5, 1080p, Dec 2026). We own these, so no stock licence applies.
Masters live in tools/demo-builder/hf/<id>.mp4 (not in git; download them from Evan's Higgsfield library).
An entry is (slug, kind, hero_id[, film_id]): hero_id is the short loop that plays in the video band, film_id the 8s
before-to-after time-lapse that plays as you scroll through the opening screen (one continuous shot, no cuts). Older kinds still work: cv = Coverr, mk = Mixkit "Stock Video Free License" only.
Build the files with:  python3 make_films.py --force   (needs ffmpeg)"""

FILM_FRAMES = 72   # frames per scroll film (demo/_/film/<slug>/f01.webp ... f72.webp, 1024x576)

FILMS = {
    'Builder and carpenter':    ('builder', 'hf', 'builder', 'builder-film'),
    'Electrician':              ('electrician', 'hf', 'electrician', 'electrician-film'),
    'Painter':                  ('painter', 'hf', 'painter', 'painter-film'),
    'Plumber':                  ('plumber', 'hf', 'plumber', 'plumber-film'),
    'Cabinet maker':            ('cabinet', 'hf', 'cabinet', 'cabinet-film'),
    'Landscaping':              ('landscape', 'hf', 'landscape', 'landscape-film'),
    'Roofing':                  ('roofing', 'hf', 'roofing', 'roofing-film'),
    'Mechanic':                 ('mechanic', 'hf', 'mechanic', 'mechanic-film'),
    'Bathroom and tiling':      ('bathroom', 'hf', 'bathroom', 'bathroom-film'),
    'Concreter':                ('concreter', 'hf', 'concreter', 'concreter-film'),
    'Cleaner':                  ('cleaner', 'hf', 'cleaner', 'cleaner-film'),
    'Handyman and maintenance': ('handyman', 'hf', 'handyman', 'handyman-film'),
    'Local business':           ('general', 'hf', 'general', 'general-film'),
    'Fencing':                  ('fencing', 'hf', 'fencing', 'fencing-film'),
    'Dog groomer':              ('groomer', 'hf', 'groomer', 'groomer-film'),
    'Air conditioning':         ('aircon', 'hf', 'aircon', 'aircon-film'),
    'Pressure cleaning':        ('pressure', 'hf', 'pressure', 'pressure-film'),
    'Car detailing':            ('detailing', 'hf', 'detailing', 'detailing-film'),
    'Lawn and garden':          ('lawn', 'hf', 'lawn', 'lawn-film'),
    'Sheds':                    ('sheds', 'hf', 'sheds', 'sheds-film'),
    'Removalist':               ('removalist', 'hf', 'removalist', 'removalist-film'),
    'Pest control':             ('pest', 'hf', 'pest', 'pest-film'),
    'Flooring and coatings':    ('flooring', 'hf', 'flooring', 'flooring-film'),
    'Plastering and rendering': ('plaster', 'hf', 'plaster', 'plaster-film'),
    'Earthmoving':              ('earthmoving', 'hf', 'earthmoving', 'earthmoving-film'),
    'Tree services':            ('tree', 'hf', 'tree', 'tree-film'),
    'Locksmith':                ('locksmith', 'hf', 'locksmith', 'locksmith-film'),
    'Solar':                    ('solar', 'hf', 'solar', 'solar-film'),
    'Carpet cleaning':          ('carpet', 'hf', 'carpet', 'carpet-film'),
    'Paving and driveways':     ('paving', 'hf', 'paving', 'paving-film'),
    'Rubbish removal':          ('rubbish', 'hf', 'rubbish', 'rubbish-film'),
    'Glazier':                  ('glazier', 'hf', 'glazier', 'glazier-film'),
    'Pools':                    ('pools', 'hf', 'pools', 'pools-film'),
}

# (title, italic line, one short sentence) x4 per film slug, matching the stages of each trade's scroll film.
FILM_CH = {
 'general': [("Before dawn,","still shut.","The street's quiet and we're on our way in."),("Lights on,","getting ready.","Everything set up before the first person walks in."),("Doors open,","come on in.","Ring, message or just drop by."),("Open,","and busy.","The way we like it. Come and say hello.")],
 'builder': [("Slab down,","set out true.","Footings, slab and set-out checked before a stick goes up."),("Framed up,","square and plumb.","Walls and trusses stood, braced and inspected."),("Closed in,","sheathed tight.","Wrapped, clad, roofed and locked up against the weather."),("Handed over,","keys in hand.","Every detail finished and walked through with you.")],
 'electrician': [("Bare wires,","dark rooms.","We find the fault or plan the job before anything is touched."),("Wired in,","done safely.","Licensed work, tested and to standard."),("Lights on,","room by room.","Downlights, power points and switchboards that just work."),("All done,","certified.","Tested, tidied and signed off before we leave.")],
 'painter': [("Prepped first,","properly.","Drop sheets down, cracks filled, surfaces sanded."),("Primed,","ready for colour.","The right undercoat so the finish lasts."),("Cut in,","rolled smooth.","Crisp lines and even coats, wall by wall."),("Fresh,","and finished.","Furniture back, floors clean, colour you love.")],
 'plumber': [("Stripped back,","pipes exposed.","We find the problem fast and explain the fix."),("Connected,","and sealed.","Quality fittings, waterproofed and pressure tested."),("Fitted out,","piece by piece.","Taps, toilets, vanities and hot water installed right."),("Running clear,","job done.","Tested, tidied and nothing left dripping.")],
 'cabinet': [("Measured,","to the millimetre.","Every wall, corner and appliance checked on site."),("Carcasses in,","level and true.","Built in our workshop, fitted on site."),("Doors on,","benchtop down.","Timber, stone and hardware you choose."),("Finished,","made to last.","Soft-close, aligned and ready to use.")],
 'landscape': [("Bare dirt,","big ideas.","We walk the yard with you and sketch the plan."),("Shaped,","and built.","Walls, edges, drainage and paths go in first."),("Planted,","and turfed.","Natives, trees and lawn chosen for your site."),("Your garden,","grown in.","A yard you'll actually want to be in.")],
 'roofing': [("Old roof,","off.","Rusted sheets and broken tiles stripped back safely."),("Battened,","and sarked.","New frame fixings and insulation where it counts."),("Sheeted,","row by row.","Colorbond laid straight and screwed down tight."),("Capped,","and weathertight.","Ridges, flashings and gutters finished clean.")],
 'mechanic': [("Booked in,","checked over.","We look first and call you before any extra work."),("Wheels off,","worn parts out.","Brakes, belts and fluids done to spec."),("Built back,","tested.","Road-tested and double-checked."),("Back on the road,","clean.","Ready when we said it would be.")],
 'bathroom': [("Stripped back,","to the frame.","Old tiles and fittings out, walls checked."),("Waterproofed,","certified.","The part you never see, done right."),("Tiled,","line by line.","Large-format tiles laid flat and grouted clean."),("Finished,","like a hotel.","Fixtures in, silicone neat, ready to use.")],
 'concreter': [("Formed up,","and meshed.","Levels set, falls checked, steel in place."),("Poured,","and screeded.","The right mix, placed and levelled."),("Trowelled,","to a finish.","Smooth, broom or exposed aggregate."),("Cured,","and clean.","A driveway built to last.")],
 'cleaner': [("Before,","the mess.","We start where you need us most."),("Cleared,","and dusted.","Every surface, top to bottom."),("Floors,","to finish.","Vacuumed, mopped and gleaming."),("Spotless,","and calm.","A home that feels like a reset.")],
 'handyman': [("The list,","handled.","All the little jobs, one visit."),("Patched,","and painted.","Holes filled, marks gone."),("Fixed,","and rehung.","Doors, shelves and taps sorted."),("Done,","properly.","Tidy, finished and ready to use.")],
 'fencing': [("Old fence,","out.","Leaning palings removed and taken away."),("Posts set,","in concrete.","Straight lines, solid footings."),("Boarded up,","slat by slat.","Timber, Colorbond or aluminium."),("Finished,","gate swinging.","Neat, private and built to last.")],
 'groomer': [("Arrived,","a bit scruffy.","A gentle hello and a check of coat and skin."),("Bathed,","and conditioned.","Warm water, kind products."),("Dried,","and trimmed.","Calm handling, neat styling."),("Ready to go,","looking sharp.","Fluffy, fresh and proud of it.")],
 'aircon': [("Too hot,","to sleep.","We size the right system for the room."),("Mounted,","and piped.","Neat install, hidden lines."),("Switched on,","cooling fast.","Tested and set up with you."),("Cool,","and quiet.","Comfortable all summer.")],
 'pressure': [("Grime,","and mould.","Years of build-up on paths and drives."),("Blasted,","stripe by stripe.","The right pressure for the surface."),("Rinsed,","and revealed.","The original colour comes back."),("Like new,","again.","Clean, safe and less slippery.")],
 'detailing': [("Dull,","and swirled.","We inspect the paint under the lights."),("Washed,","and decontaminated.","Clay bar, iron remover, the lot."),("Polished,","to a mirror.","Swirls and scratches corrected."),("Protected,","and gleaming.","Ceramic coating to protect the finish.")],
 'lawn': [("Overgrown,","and patchy.","We take it back to a clean start."),("Mowed,","and edged.","Sharp edges, even height."),("Weeded,","and fed.","Beds mulched, lawn fertilised."),("Striped,","and lush.","A yard that looks after itself.")],
 'sheds': [("Slab,","ready.","Site checked, plans and permits sorted."),("Frame,","up.","Steel portals and purlins bolted tight."),("Clad,","and roofed.","Colorbond walls and roof sheets."),("Doors on,","good to go.","A shed built for the long haul.")],
 'removalist': [("Packed,","and wrapped.","Furniture blanketed, boxes labelled."),("Carried,","with care.","Stairs, tight doors and heavy lifts handled."),("Moved,","on time.","Loaded tight and driven safely."),("Unpacked,","and home.","Everything placed where you want it.")],
 'pest': [("Inspected,","inside and out.","Roof void, sub-floor, eaves and garden."),("Found,","and treated.","The right product for the pest."),("Barrier,","all the way round.","Protection where they get in."),("Safe,","and sound.","Treatments explained, with a written report.")],
 'flooring': [("Ground back,","to sound concrete.","Old coatings, oil and cracks dealt with."),("Primed,","and sealed.","A base coat that grips."),("Coated,","and flaked.","Epoxy, flake or timber, your pick."),("Showroom,","gloss.","Tough, easy to clean and looks great.")],
 'plaster': [("Patchy,","and cracked.","We assess the wall and fix the substrate."),("Meshed,","and base-coated.","Strength where it's needed."),("Rendered,","trowelled smooth.","Clean lines and even texture."),("Finished,","crisp and modern.","A facade that lifts the whole house.")],
 'earthmoving': [("Rough block,","overgrown.","We look at access, levels and soil."),("Cleared,","and cut.","Excavators and tippers on the job."),("Levelled,","and compacted.","A flat, firm pad to build on."),("Ready,","to build.","Tidy site, spoil removed.")],
 'tree': [("Overgrown,","and overhanging.","We assess the tree and the risks first."),("Climbed,","and pruned.","Qualified arborists, roped in safely."),("Lowered,","with care.","No damage to roofs, fences or gardens."),("Shaped,","and healthy.","A clear roof and a better tree.")],
 'locksmith': [("Old lock,","worn out.","We check the door and what you need."),("Removed,","cleanly.","No damage to the door or frame."),("Fitted,","and set.","Quality deadlocks and smart locks."),("Locked,","and secure.","Keys cut and tested on the spot.")],
 'solar': [("Bare roof,","full sun.","We check orientation, shade and your bills."),("Rails,","mounted.","Fixed to the structure, sealed and safe."),("Panels,","row by row.","Quality panels, neat cabling."),("Switched on,","saving.","Inverter set up and monitoring live.")],
 'carpet': [("Stained,","and tired.","We test the fibres and pre-treat spots."),("Steam,","deep clean.","Hot water extraction pulls the dirt out."),("Stains,","lifted.","Spot treatments for the stubborn ones."),("Fresh,","and soft.","Dry in hours, not days.")],
 'paving': [("Bare dirt,","to start.","Levels, falls and drainage planned."),("Base,","compacted.","Crushed rock and sand screeded flat."),("Laid,","row by row.","Herringbone, stack bond or random."),("Finished,","and swept.","Edges cut, joints sanded, ready to drive on.")],
 'rubbish': [("Piled up,","and stuck.","Tell us what's going and we quote on the spot."),("Loaded,","fast.","We do all the lifting."),("Cleared,","to the dirt.","Green waste, junk and old furniture gone."),("Clean,","and tidy.","Swept up and recycled where we can.")],
 'glazier': [("Broken,","or boarded.","We measure up and make it safe."),("Framed,","and fitted.","Aluminium or timber frames installed square."),("Glazed,","and sealed.","Safety, double or tinted glass."),("Clear,","and quiet.","Light in, drafts and noise out.")],
 'pools': [("Bare yard,","big plans.","Design, engineering and approvals sorted."),("Dug,","and shelled.","Excavation, steel and concrete."),("Tiled,","and coped.","Waterline tiles and coping laid by hand."),("Filled,","and swimming.","Balanced water and a handover lesson.")],
}

def film(trade):
    """'/demo/_/film/<slug>/' for a trade with a clip, else ''."""
    f = FILMS.get(trade)
    return f'/demo/_/film/{f[0]}/' if f else ''

def film_ch(trade):
    """The four chapter captions shown over a trade's scroll film, or []."""
    f = FILMS.get(trade)
    return FILM_CH.get(f[0], []) if f else []
