"""Demo home page v9 ("flagship"): the floating film you drag through, the rotating word, service films, GSAP motion.
The page itself is v9_home.html, a template with {{slots}}. gen.py (here, home()) and worker/demo.js (v9Home) fill the same
slots from the same data, which export_packs.py copies into worker/demo-packs.js as PACKS.V9. Keep the two in step: parity.py.

Wording is written the way the tradie would say it: "we" and "you", short plain sentences, no slogans, and no claims
we can't know (no prices, years in business, insurance or guarantees). {town} is filled in. [[..]] marks the highlighted phrase."""
import json, os, re, html
from urllib.parse import quote
from films import FILMS
from trades import GENERAL

E = html.escape
HERE = os.path.dirname(os.path.abspath(__file__))
TEMPLATE = open(os.path.join(HERE, 'v9_home.html'), encoding='utf-8').read()
# The inner pages (services, one per service, about, reviews, contact) share the home page's head, header and footer, and its
# quote block. v9_inner.html holds each page's own sections, under <!--@name--> markers.
_QSEC = re.search(r'<section class="q">.*?</section>\n', TEMPLATE, re.S).group(0)
INNER = {'head': re.sub(r'<link rel="preload" as="image"[^>]*>\n', '', TEMPLATE.split('<main>')[0]).replace('<body>', '<body class="in">'),
         'tail': TEMPLATE.split('</main>')[1]}
for _n, _t in re.findall(r'<!--@(\w+)-->\n(.*?)(?=<!--@|\Z)', open(os.path.join(HERE, 'v9_inner.html'), encoding='utf-8').read(), re.S):
    INNER[_n] = _t.replace('{{q_sec}}', _QSEC)

# h1, lede, lead + 4 rotating words, statement, (band heading, band line), quote heading
COPY = {
 'Electrician': dict(h1="Power's out? Lights flickering? Ring us.", lede="Licensed sparkies in {town}. Faults, switchboards, lights and power points.",
    lead="{town} sparkies for", words=["faults.", "switchboards.", "lighting.", "power points."],
    st="Tripping switch, dead power point, new downlights, whole rewires. [[Licensed and tested]], and we turn up when we say.",
    band=("If it sparks, smells or trips, stop using it.", "Then ring us. We find the fault before we touch anything else."), q="What's playing up?"),
 'Painter': dict(h1="Paint that still looks good in five years.", lede="House painters in {town}. Inside, outside, roofs and fences.",
    lead="{town} homes, painted", words=["properly.", "on time.", "cleanly.", "to last."],
    st="We fill the cracks, sand it back and prime before any colour goes on. [[Prep is most of the job]], and it's the bit you can't see.",
    band=("Two coats. Every time.", "No thinning the paint, no skipping the undercoat."), q="What needs painting?"),
 'Builder and carpenter': dict(h1="Extensions, decks and renos, built square.", lede="Builders and carpenters in {town}. We quote it, we build it, we finish it.",
    lead="Built in {town},", words=["square.", "on budget.", "to code.", "to last."],
    st="Decks, pergolas, extensions, full renovations. [[One builder]] from the first measure to the last screw, not a new face every week.",
    band=("We don't disappear halfway through.", "You get a start date and we stick to it."), q="What are you building?"),
 'Plumber': dict(h1="Leaking, blocked or no hot water? Ring us.", lede="Licensed plumbers in {town}. Taps, toilets, drains, gas and hot water.",
    lead="{town} plumbers for", words=["leaks.", "blocked drains.", "hot water.", "gas."],
    st="Burst pipe, dripping tap, blocked drain, dead hot water system. [[We tell you the price]] before we pick up a tool.",
    band=("Water where it shouldn't be? Turn it off at the meter.", "Then ring us and we'll talk you through it till we get there."), q="What's gone wrong?"),
 'Cabinet maker': dict(h1="Kitchens and cabinets made to fit your house.", lede="Cabinet makers in {town}. Kitchens, wardrobes, laundries and vanities.",
    lead="Made in {town},", words=["to measure.", "by hand.", "to fit.", "to last."],
    st="We measure your room, build it in our workshop and fit it ourselves. [[Nothing flat-packed]], nothing that nearly fits.",
    band=("Soft-close everything.", "Drawers that still run straight after years of slamming."), q="What are we making?"),
 'Landscaping': dict(h1="A backyard you'll actually spend time in.", lede="Landscapers in {town}. Retaining walls, paving, turf and planting.",
    lead="{town} yards,", words=["built.", "planted.", "turfed.", "finished."],
    st="Retaining walls, paths, turf, garden beds. We sort the [[drainage first]], so it still looks good after a wet winter.",
    band=("Plants that survive a {town} summer.", "We pick what suits your soil, not what looks good in a catalogue."), q="What's the yard need?"),
 'Roofing': dict(h1="Roof leaking? We'll find it and fix it.", lede="Roofers in {town}. Leaks, re-roofs, gutters and storm damage.",
    lead="{town} roofs,", words=["fixed.", "replaced.", "sealed.", "sorted."],
    st="Leaks, rusted sheets, cracked tiles, full re-roofs. [[We get up there and look]] before we quote, and we show you the photos.",
    band=("A drip inside means it's been leaking a while.", "Get it looked at before the ceiling goes."), q="What's the roof doing?"),
 'Mechanic': dict(h1="Servicing and repairs, without the runaround.", lede="Mechanics in {town}. Logbook services, brakes, rego checks and repairs.",
    lead="{town} cars, kept", words=["serviced.", "safe.", "on the road.", "running."],
    st="Logbook services, brakes, clutches, rego checks. [[We ring you first]] if we find anything extra, and you decide.",
    band=("We show you the old parts.", "So you can see what was worn and why we changed it."), q="What's the car doing?"),
 'Bathroom and tiling': dict(h1="Bathrooms that don't leak, tiled dead straight.", lede="Tilers and bathroom renovators in {town}. Showers, floors, splashbacks and full renos.",
    lead="{town} bathrooms,", words=["stripped.", "waterproofed.", "tiled.", "finished."],
    st="Full bathroom renos, showers, splashbacks, floors. The [[waterproofing]] is the part you never see, so we do it properly.",
    band=("Straight lines or we pull it up.", "Grout lines that run true from one wall to the other."), q="What are we tiling?"),
 'Concreter': dict(h1="Driveways and slabs that don't crack up.", lede="Concreters in {town}. Driveways, shed slabs, paths and patios.",
    lead="{town} concrete,", words=["formed.", "poured.", "finished.", "done right."],
    st="Driveways, shed slabs, paths, exposed aggregate. [[Proper base, proper steel]], and the falls checked so water runs away from the house.",
    band=("Concrete only gets one go.", "So we get the prep right before the truck turns up."), q="What are we pouring?"),
 'Cleaner': dict(h1="Come home and the cleaning's done.", lede="House cleaners in {town}. Regular cleans, end of lease and one-off deep cleans.",
    lead="{town} homes, left", words=["clean.", "fresh.", "tidy.", "sorted."],
    st="Weekly, fortnightly, end of lease or a one-off scrub. [[Same cleaner each visit]] where we can, so they know your place.",
    band=("We do the bits you put off.", "Ovens, shower screens, skirting boards, behind the toilet."), q="What needs cleaning?"),
 'Local business': dict(h1="Good to see you. What can we do for you?", lede="{label} in {town}. Ring, send a message or drop in.",
    lead="{town} locals,", words=["welcome.", "booked in.", "looked after.", "sorted."],
    st="We're a local {town} business, not a call centre. [[You deal with us]], and we'll remember you next time.",
    band=["Drop in any time we're open.", "Or ring first if you'd rather. Either way you'll talk to a real person."], q="What can we help with?"),
 'Handyman and maintenance': dict(h1="That list of jobs on the fridge? We'll do it.", lede="Handyman in {town}. Repairs, flat-packs, doors, shelves and odd jobs.",
    lead="{town} odd jobs,", words=["fixed.", "hung.", "patched.", "done."],
    st="Sticking doors, holes in walls, shelves, flat-packs, leaky taps. [[One visit]], and the whole list gets done.",
    band=("No job too small.", "If it's been annoying you for six months, that's the one to ring about."), q="What's on the list?"),
 'Fencing': dict(h1="Fences that stay straight.", lede="Fencers in {town}. Colorbond, timber, pool fencing and gates.",
    lead="{town} fences,", words=["straight.", "solid.", "private.", "built."],
    st="Colorbond, timber paling, pool fences, gates. [[Posts set in concrete]], lines run with a string, old fence taken away.",
    band=("Good fences start with the posts.", "Deep holes, proper concrete, and we wait for it to set."), q="What fence do you need?"),
 'Dog groomer': dict(h1="Scruffy dog in. Happy dog out.", lede="Dog grooming in {town}. Wash, dry, clip and nails.",
    lead="{town} dogs, sent home", words=["clean.", "clipped.", "fluffy.", "happy."],
    st="Wash and dry, full clips, nails, a puppy's first groom. [[No rushing]], and nervous dogs get extra time.",
    band=("Nervous dog? Tell us.", "We go slow, take breaks and never force it."), q="What does your dog need?"),
 'Air conditioning': dict(h1="Aircon not keeping up? We'll sort it.", lede="Aircon installers in {town}. Split systems, ducted, servicing and repairs.",
    lead="{town} homes, kept", words=["cool.", "warm.", "comfortable.", "running."],
    st="New split systems, ducted, services, breakdowns. [[We size it for your room]], so it's not running flat out all summer.",
    band=("Blowing warm? Check the filter first.", "If that's not it, ring us before the next hot day."), q="What's the aircon doing?"),
 'Pressure cleaning': dict(h1="That driveway's not grey. It's just dirty.", lede="Pressure cleaning in {town}. Driveways, paths, houses and roofs.",
    lead="{town} driveways, back to", words=["clean.", "bright.", "new.", "safe."],
    st="Driveways, paths, house washes, roofs, pool surrounds. [[Mould, oil and years of grime]] gone in an afternoon.",
    band=("Slippery path? That's mould.", "It comes off, and it's a lot safer when it does."), q="What needs a blast?"),
 'Car detailing': dict(h1="We come to you and make the car look new.", lede="Mobile car detailing in {town}. Wash, interior, cut and polish.",
    lead="{town} cars, left", words=["clean.", "shiny.", "fresh.", "spotless."],
    st="Full details, interiors, cut and polish, pre-sale tidy-ups. [[We come to you]], so you don't have to go anywhere.",
    band=("Kids, dogs, beach sand. We've seen worse.", "Seats shampooed, vents cleaned, and the smell gone."), q="What's the car need?"),
 'Lawn and garden': dict(h1="Your weekend back. We'll do the lawn.", lede="Lawn mowing and gardening in {town}. Mowing, hedges, weeding and clean-ups.",
    lead="{town} lawns, kept", words=["mown.", "edged.", "green.", "tidy."],
    st="Mowing, edging, hedges, weeding, big clean-ups. [[We take the clippings]] and green waste with us.",
    band=("Overgrown? Doesn't bother us.", "One big tidy-up, then we keep it that way."), q="What's the yard need?"),
 'Sheds': dict(h1="Sheds, garages and carports that stay up.", lede="Shed builders in {town}. Slab, frame, roller doors and council paperwork.",
    lead="{town} sheds,", words=["engineered.", "slabbed.", "built.", "finished."],
    st="Garages, farm sheds, carports, patios. [[We do the slab and the council forms too]], so you deal with one crew.",
    band=("Built for the wind out here.", "Engineered for your block, not a one-size kit."), q="What are we building?"),
 'Removalist': dict(h1="Moving day sorted. Nothing broken.", lede="Removalists in {town}. Local moves, country runs, packing and storage.",
    lead="{town} moves,", words=["packed.", "loaded.", "delivered.", "done."],
    st="Houses, units, offices, single items. [[We wrap it, carry it and put it where you want it]], not just in the garage.",
    band=("The piano. The fridge. The stairs.", "We've got the trolleys, the blankets and the backs for it."), q="What are we moving?"),
 'Pest control': dict(h1="Something crawling around? We'll get rid of it.", lede="Pest control in {town}. Termites, spiders, cockroaches, ants and rodents.",
    lead="{town} homes, free of", words=["termites.", "spiders.", "roaches.", "rodents."],
    st="Termite inspections, general sprays, rodents, end of lease treatments. [[We tell you what we used]] and how long to keep kids and pets off it.",
    band=("Seen one? There are more.", "Especially termites. Get it checked before they find the frame."), q="What have you seen?"),
 'Flooring and coatings': dict(h1="New floors, laid flat and finished clean.", lede="Flooring in {town}. Timber, hybrid, vinyl, epoxy and polished concrete.",
    lead="{town} floors,", words=["levelled.", "laid.", "sealed.", "finished."],
    st="Hybrid, timber, vinyl plank, epoxy garage floors. [[We fix the subfloor first]], because that's what makes a floor creak or lift.",
    band=("Creaky floor? It's what's underneath.", "We sort that before a single board goes down."), q="What floor are we doing?"),
 'Plastering and rendering': dict(h1="Walls so smooth you won't see the join.", lede="Plasterers and renderers in {town}. New walls, ceilings, repairs and render.",
    lead="{town} walls,", words=["hung.", "set.", "sanded.", "smooth."],
    st="New plasterboard, ceilings, patch repairs, cornice, render. [[Sanded and ready for paint]], with the dust cleaned up.",
    band=("Sagging ceiling? Don't leave it.", "It only gets heavier. We'll re-fix it or replace it."), q="What needs plastering?"),
 'Earthmoving': dict(h1="Need dirt moved? We've got the gear.", lede="Earthmoving in {town}. Site cuts, trenching, driveways, dams and clean-ups.",
    lead="{town} blocks,", words=["cleared.", "cut.", "levelled.", "ready."],
    st="House pads, trenches, driveways, dams, block clearing. [[Right machine for the job]], so you're not paying for a big digger to dig a small trench.",
    band=("Levels matter.", "Get the pad wrong and everything built on it is wrong."), q="What needs digging?"),
 'Tree services': dict(h1="Big tree, tight spot? That's our day job.", lede="Tree lopping in {town}. Removals, pruning, stump grinding and storm clean-ups.",
    lead="{town} trees,", words=["pruned.", "removed.", "ground out.", "cleaned up."],
    st="Removals, pruning, stump grinding, storm damage. [[Roped down in sections]], nothing dropped on the fence, and the mess chipped and gone.",
    band=("Branch over the roof?", "Get it down before the next storm does it for you."), q="What tree's the problem?"),
 'Locksmith': dict(h1="Locked out? We'll get you back in.", lede="Locksmiths in {town}. Lockouts, rekeys, new locks and car keys.",
    lead="{town} locks,", words=["opened.", "rekeyed.", "replaced.", "secured."],
    st="Lockouts, rekeys, deadlocks, car keys, safes. [[Price over the phone]] before we drive out, so there's no shock at the door.",
    band=("Just moved in? Rekey the locks.", "You don't know who's still got a key."), q="What's the lock problem?"),
 'Solar': dict(h1="Stop paying so much for power.", lede="Solar installers in {town}. Panels, batteries, inverters and repairs.",
    lead="Solar in {town},", words=["designed.", "installed.", "connected.", "working."],
    st="Panels, batteries, inverter swaps, system checks. [[We work the numbers out on your actual bills]], not a brochure average.",
    band=("System not making what it used to?", "Dirty panels or a tired inverter. We'll test it and tell you."), q="What are you after?"),
 'Carpet cleaning': dict(h1="That stain? It'll probably come out.", lede="Carpet cleaning in {town}. Steam cleaning, stains, rugs and couches.",
    lead="{town} carpets, left", words=["clean.", "fresh.", "soft.", "like new."],
    st="Steam cleaning, stain removal, rugs, lounges, end of lease. [[We move the furniture]] and put it back.",
    band=("Pets? Kids? Red wine?", "We've had all three in one lounge room."), q="What needs cleaning?"),
 'Paving and driveways': dict(h1="Driveways and paths that stay flat.", lede="Pavers in {town}. Driveways, paths, patios and pool surrounds.",
    lead="{town} paving,", words=["dug out.", "based.", "laid.", "finished."],
    st="Driveways, paths, patios, pool surrounds. [[The base is what matters]], so we dig deep and compact it before a paver goes down.",
    band=("Sunken pavers mean a bad base.", "We lift them, fix what's underneath and relay."), q="What are we paving?"),
 'Rubbish removal': dict(h1="Point at it. We'll take it away.", lede="Rubbish removal in {town}. Household junk, green waste and builders' waste.",
    lead="{town} junk,", words=["loaded.", "hauled.", "sorted.", "gone."],
    st="Garage clear-outs, green waste, old furniture, renovation rubble. [[We do all the lifting]] and sweep up after.",
    band=("Garage you can't park in?", "Show us the pile and we'll tell you what it takes."), q="What needs to go?"),
 'Glazier': dict(h1="Broken glass? We'll make it safe and fix it.", lede="Glaziers in {town}. Broken windows, shower screens, mirrors and splashbacks.",
    lead="{town} glass,", words=["measured.", "cut.", "fitted.", "sealed."],
    st="Broken windows, shower screens, mirrors, splashbacks, pet doors. [[Safety glass where the code needs it]], and the old glass taken away.",
    band=("Cracked pane? Tape it and stay clear.", "Then ring us. We make it safe first."), q="What glass do you need?"),
 'Pools': dict(h1="Less time cleaning the pool. More time in it.", lede="We clean, fix and look after backyard pools around {town}. Ring us for a quote.",
    lead="We keep {town} pools", words=["clean.", "blue.", "safe.", "running."],
    st="Weekly cleans, green pool rescues, new pumps, full renos. [[Same crew]] every time, and we answer the phone.",
    band=("If you can't see the bottom, call us.", "Cloudy water is nearly always the filter or the chemicals. Both are fixable."), q="What's up with your pool?"),
}

# Where a trade's home page wording doesn't fit a country (no termites in the UK), that country's own lines go here.
MCOPY = {'UK': {'Pest control': dict(lede="Pest control in {town}. Rats, mice, wasps, bed bugs and ants.", words=["rats.", "mice.", "wasps.", "bed bugs."],
    st="Rats in the loft, a wasp nest, bed bugs, end of tenancy treatments. [[We tell you what we used]] and how long to keep kids and pets off it.",
    band=("Seen one? There are more.", "Especially mice. Get it looked at before they're in the walls."))}}
copy_for = lambda key, m: dict(COPY[key], **MCOPY.get(m, {}).get(key, {}))

# Extra footage a trade has beyond its hero film (made in Higgsfield). Pools is the only one so far; other trades use photos there.
P = '/demo/_/img/pools/'
EXTRA = {
 'Pools': dict(water=True, hint="Drag to watch a pool go in. Poke the water.", hint_m="Drag across to watch a pool go in",
    ticks=["Bare yard", "Dug", "Tiled", "Swimming"],
    stages=[["Just a backyard.", "Plans drawn, council paperwork done."], ["Hole dug, shell in.", "Dig, steel, then concrete."],
            ["Tiles and coping on.", "Laid by hand, one at a time."], ["Full. Jump in.", "Water balanced, and we show you how it all works."]],
    st_v=[P + 'under.webp', P + 'under-loop.mp4'],
    svc=[[P + 'cleaning.webp', P + 'clean-v.mp4'], [P + 'green.webp', P + 'green-v.mp4'], [P + 'equipment.webp', P + 'equip-v.mp4'],
         [P + 'inspection-test.webp', P + 'inspect-v.mp4'], [P + 'renovation.webp', P + 'reno-v.mp4']],
    band=[P + 'dive.webp', P + 'dive.mp4', P + 'dive-scrub.mp4'],
    reel=[P + 'green-clear.webp', P + 'green-clear.mp4', P + 'green-clear-scrub.mp4', "Same pool, a few days apart"],
    aerial=[P + 'aerial.webp', P + 'aerial-loop.mp4'], night=[P + 'night.webp', P + 'night-loop.mp4']),
}
# Every other trade: 7 Higgsfield photos (5 services, a close-up, a wide shot) and a short film for the first HF_FILMS services,
# in demo/_/img/<film slug>/ (s1..s5.webp, s1..s3.mp4, st.webp, where.webp). 'own' = the close-up and wide shot give way to the
# business's own photos when a build has them.
HF_FILMS = 3
for _k, _f in FILMS.items():
    if _k in EXTRA: continue
    _d = '/demo/_/img/%s/' % _f[0]
    EXTRA[_k] = dict(own=True, dir=_d, svc=[[_d + 's%d.webp' % i, _d + 's%d.mp4' % i if i <= HF_FILMS else ''] for i in range(1, 6)],
                     st_v=[_d + 'st.webp', ''], aerial=[_d + 'where.webp', ''])
# The general layout (any business that isn't a trade): the film is a shopfront opening for the day, and a business with its own
# Google photos shows those beside its services in place of ours (rows_own), since ours can't know what the business does.
# Exploded view: a clip of the trade's main bit of gear pulling apart (in "How a job goes"), with each part named where it lands.
# [still, film, scroll film, caption, [[place across the frame in %, part name]]]. Plumbers only so far.
_PL = '/demo/_/img/plumber/'
EXTRA['Plumber']['reel'] = [_PL + 'apart.webp', _PL + 'apart.mp4', _PL + 'apart-scrub.mp4', "What's inside a hot water system",
    [[13.5, 'Outer jacket'], [29.6, 'Insulation'], [45.2, 'Tank'], [55.2, 'Anode rod'], [60.4, 'Dip tube'], [66.4, 'Relief valve'], [76.6, 'Gas control'], [88.6, 'Burner']]]
EXTRA['Local business'].update(rows_own=True, hint="Drag to open up for the day", hint_m="Drag across to open up for the day",
                               panel="A local business opening for the day. Drag or use the slider below to move through it.")
# Trades with their own US and UK photos (demo/_/img/<slug>/us|uk/: s1..s5 + where). Those markets show them in place of the
# Australian set, without hover films for now; a trade with no set for the market keeps the Australian photos and films.
_IMG = os.path.join(HERE, '..', '..', 'demo', '_', 'img')
MKT = {m: sorted({f[0] for f in FILMS.values() if all(os.path.exists(os.path.join(_IMG, f[0], m.lower(), n + '.webp')) for n in ('s1', 's2', 's3', 's4', 's5', 'where'))}) for m in ('US', 'UK')}
TOWN_FAQ = ("I'm out of town. Will you come?", "We're in {town} and cover the towns around it. Give us a ring and we'll tell you straight.")
HINT = ("Drag to watch the job happen", "Drag across to watch the job happen")
ARROW = '<svg class="i" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>'
# Trades with a full-screen scroll film (demo/_/film/<slug>/s/, made by make_scroll.py): the film is the hero and plays as you scroll.
# n / nm = frames on desktop / phone, secs = film length, at = the second where stages 2, 3 and 4 begin.
SCROLL = {
 '/demo/_/film/plumber/': dict(n=361, nm=181, secs='15.0', at=['2.6', '6.5', '10.7']),
 '/demo/_/film/electrician/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/builder/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/painter/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/cabinet/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/landscape/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/roofing/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/mechanic/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/bathroom/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/concreter/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/cleaner/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/general/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/handyman/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/fencing/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/groomer/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/aircon/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/pressure/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/detailing/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/lawn/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/sheds/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/removalist/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/pest/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/flooring/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/plaster/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/earthmoving/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/tree/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/locksmith/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/solar/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/carpet/': dict(n=361, nm=181, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/paving/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/rubbish/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/glazier/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
 '/demo/_/film/pools/': dict(n=181, nm=120, secs='15.0', at=['2.5', '6.5', '10.7']),
}
TEMPLATE_F = re.sub(r'<section class="hx">.*?</section>\n', lambda m: open(os.path.join(HERE, 'v9_film.html'), encoding='utf-8').read(), TEMPLATE, count=1, flags=re.S) \
    .replace('{{film}}f72.webp" media', '{{sf}}f001.webp" media').replace('{{film}}m/f72.webp" media', '{{sf}}m/f001.webp" media')
V9 = {'TEMPLATE': TEMPLATE, 'TEMPLATE_F': TEMPLATE_F, 'SCROLL': SCROLL, 'INNER': INNER, 'COPY': COPY, 'MCOPY': MCOPY, 'EXTRA': EXTRA, 'MKT': MKT, 'TOWN_FAQ': list(TOWN_FAQ), 'HINT': list(HINT), 'ARROW': ARROW}

enc = lambda s: quote(s, safe="!'()*-._~")
VID = '<video muted loop playsinline preload="none" aria-hidden="true" data-src="%s"></video>'


def loc_template(Lx, tpl=None):
    """A page template with the market's words in its own text (not in tags, slots, styles or scripts)."""
    part = lambda t: ''.join(p if p.startswith('{{') else Lx(p) for p in re.split(r'(\{\{\w+\}\})', t))
    return re.sub(r'(<(?!style|script)[^<>]*>)([^<>]+)(?=<)', lambda m: m.group(1) + part(m.group(2)), TEMPLATE if tpl is None else tpl)

fill = lambda t, v: re.sub(r'\{\{(\w+)\}\}', lambda m: v[m.group(1)], t)


def lockup(name, town):
    """Wordmark for a business with no logo: the name on two balanced lines (second in the trade colour) over the town."""
    w = name.split(' ')
    k, best = 0, None
    for i in range(1, len(w)):
        m = max(len(' '.join(w[:i])), len(' '.join(w[i:])))
        if best is None or m < best:
            k, best = i, m
    if not k:
        return f'<span class="lk"><b>{E(name)}</b><small>{E(town)}</small></span>'
    return f'<span class="lk"><b>{E(" ".join(w[:k]))}</b> <i>{E(" ".join(w[k:]))}</i><small>{E(town)}</small></span>'


def slots(c, key, pk, x):
    """x: film (folder), frames, chapters [(a, b, text)], steps [(title, text)], quotes [(name, text)], raw (own photo count),
    gal [(thumb, alt)], ld (json-ld script), title, desc, town_state."""
    cp, ex, town = copy_for(key, c.get('m', 'AU')), EXTRA.get(key, {}), c['town']
    mk = c.get('m', 'AU')
    if ex.get('dir') and ex['dir'].split('/')[-2] in MKT.get(mk, ()):
        _d = ex['dir'] + mk.lower() + '/'
        ex = dict(ex, svc=[[_d + 's%d.webp' % i, ''] for i in range(1, 6)], aerial=[_d + 'where.webp', ''])
    if ex.get('rows_own') and not c['stock']: ex = dict(ex, svc=None)
    Lx = c.get('L') or (lambda s: s)   # the market's words (US, UK); Australian text passes through unchanged
    T = lambda s: E(Lx(s.replace('{town}', town).replace('{label}', c['trade_label'])))
    ph, base, film = c['ph'], c['base'], x['film']
    pick = lambda k: ph[k % len(ph)] if ph else ''
    stages = ex.get('stages') or [[a + ' ' + b, t] for a, b, t in x['chapters']]
    ticks = ex.get('ticks') or [re.sub(r'[,.]+$', '', a) for a, b, t in x['chapters']]
    stages, ticks, words = [[Lx(a), Lx(b)] for a, b in stages], [Lx(t) for t in ticks], [Lx(w) for w in cp['words']]
    last = x['frames'] - 1
    pos = [0, last // 3 + 1, last * 2 // 3, last]
    svc = c['services'][:5]
    simg = [ex['svc'][i][0] if ex.get('svc') and i < len(ex['svc']) else pick(i + 1) for i in range(len(svc))]
    rows = '\n'.join(
        f'    <a class="row" href="{base}services/{s["slug"]}/" data-img="{i}">' + (f'<img class="th" src="{E(simg[i])}" alt="" loading="lazy">' if simg[i] else '')
        + f'<h3>{E(s["name"])}</h3><p>{E(s["blurb"])}</p><span class="ar">{ARROW}</span></a>' for i, s in enumerate(svc))
    flo = ''.join(f'<img src="{E(u)}" alt="" loading="lazy">' for u in simg if u) if all(simg) else ''
    if flo and ex.get('svc'): flo += ''.join(f'<video muted loop playsinline preload="none" data-v="{u[1]}"></video>' for u in ex['svc'][:len(svc)] if u[1])
    bh, bp = cp['band']
    if ex.get('band'):
        bm = f'<img src="{ex["band"][0]}" alt="" loading="lazy"><video muted loop playsinline preload="none" aria-hidden="true" data-src="{ex["band"][1]}" data-scrub="{ex["band"][2]}"></video>'
    else:
        bm = f'<img src="{film}f72.webp" srcset="{film}m/f72.webp 540w, {film}f72.webp 1600w" sizes="100vw" alt="" loading="lazy">' + VID % (film + 'hero.mp4')
    band = f'<section class="dive"><div class="dive-m">{bm}</div>\n  <div class="w"><h2>{T(bh)}</h2><p>{T(bp)}</p></div>\n</section>'
    reel = ''
    if ex.get('reel'):
        r = ex['reel']
        # an exploded view (r[4]): the film pulls a thing apart, and each part's name sits at its place across the frame
        parts = '<ol class="reel-p">' + ''.join(f'<li style="left:{x}%">{E(Lx(n))}</li>' for x, n in r[4]) + '</ol>' if len(r) > 4 else ''
        reel = f'  <div class="reel{" x" if parts else ""}"><img src="{r[0]}" alt="" loading="lazy"><video muted playsinline preload="none" aria-hidden="true" data-src="{r[1]}" data-scrub="{r[2]}" data-once></video><span class="reel-tag">{E(Lx(r[3]) if parts else r[3])}</span>{parts}</div>\n'
    reviews = ''
    if x['quotes']:
        qs = ''.join(f'<figure><blockquote>{E(t[:260])}{"…" if len(t) > 260 else ""}</blockquote><figcaption>{E(n or "Google review")}</figcaption></figure>' for n, t in x['quotes'][:3])
        score = f'<p class="rv-s"><b>{c["rating"]:.1f}</b> on Google, from {c["reviews"]} reviews</p>' if c['rating'] else '<p class="rv-s">From their Google reviews</p>'
        reviews = f'<section class="rv"><div class="w"><div class="rv-h"><h2>What customers say</h2>{score}</div><div class="rv-l">{qs}</div><a class="b o" href="{base}reviews/">All reviews</a></div></section>\n\n'
    gallery = ''
    if x['raw'] >= 3:
        gallery = '<section class="gl"><div class="w"><h2>Recent jobs</h2><div class="gl-g">' + ''.join(f'<img src="{E(u)}" alt="{E(a)}" loading="lazy">' for u, a in x['gal']) + '</div></div></section>\n\n'
    mine = ex.get('own') and not c['stock']   # a real business's own photos go in the close-up and wide slots
    vid = lambda u: VID % u if u else ''
    if ex.get('aerial') and not mine:
        aerial = f'<img src="{ex["aerial"][0]}" alt="" loading="lazy">' + vid(ex['aerial'][1])
    else:
        aerial = f'<img src="{E(pick(3))}" alt="" loading="lazy">' if ph else ''
    if ex.get('st_v') and not mine: st_v = f'<img src="{ex["st_v"][0]}" alt="" loading="lazy">' + vid(ex['st_v'][1])
    else: st_v = f'<img src="{E(pick(0))}" alt="" loading="lazy">' if ph else ''
    faqs = list(pk['faq']) if len(pk['faq']) > 3 else list(pk['faq']) + [TOWN_FAQ]
    night = ex.get('night')
    extra_li = (f'<li>ABN {E(c["abn"])}</li>' if c['abn'] and x.get('abn', True) else '') + (f'<li>{E(c["lic"])}</li>' if c.get('lic') else (f'<li class="licph">{E(c.get("lic_ph") or "Licence no.")} added before going live</li>' if c.get('lic_needed') else ''))
    v = {
        'title': E(x['title']), 'desc': E(x['desc']), 'ink6': c['ink'][1:], 'accent6': c['accent'][1:], 'accent': c['accent'], 'ink': c['ink'],
        'deep': '#062A3A' if key == 'Pools' else c['ink'], 'ld': x['ld'], 'film': film, 'frames': str(x['frames']), 'last': str(last),
        'cur': c['cur'], 'name': E(c['name']), 'fx_note': '' if c['stock'] else ', using your public Google profile', 'slug': c['slug'], 'base': base,
        'mark': f'<span class="mark logo"><img src="{E(c["logo"])}" alt=""></span>' if c.get('logo') else f'<span class="mark tr v{len(c["slug"]) % 3}">{c["cur"]}</span>',
        # no logo: the name is set as a wordmark (last word in the trade colour) over the town, so the header reads as a real logo
        'brand': E(c['name']) if c.get('logo') else lockup(c['name'], x['town_state']),
        'tel': c['tel'], 'phone': E(c['phone']), 'where': f'{E(c["trade_label"])} in {E(x["town_state"])}', 'h1': T(cp['h1']), 'lede': T(cp['lede']),
        'proof': f'<p class="hx-r"><b>{c["rating"]:.1f}</b> on Google, from {c["reviews"]} reviews</p>' if c['rating'] else '',
        'water': ' data-water' if ex.get('water') else '', 'hint': E(ex.get('hint') or HINT[0]), 'hint_m': E(ex.get('hint_m') or HINT[1]),
        'panel_label': E(ex.get('panel') or f'{c["trade_label"]} job from start to finish. Drag or use the slider below to move through it.'),
        'now_h': E(stages[-1][0]), 'now_p': E(stages[-1][1]),
        'ticks': ''.join(f'<li data-f="{pos[i]}">{E(t)}</li>' for i, t in enumerate(ticks)),
        'stages': json.dumps(stages, ensure_ascii=False, separators=(',', ':')).replace('<', '\\u003c'),
        'st_lead': T(cp['lead']), 'rot': ''.join(f'<span>{E(w)}</span>' for w in words),
        'rot_sr': E(', '.join(w.rstrip('.') for w in words[:-1]) + ' and ' + words[-1]),
        'st_p': T(cp['st']).replace('[[', '<mark>').replace(']]', '</mark>'), 'st_v': st_v, 'rows': rows, 'float': flo, 'band': band, 'reviews': reviews,
        'reel': reel, 'steps': '\n'.join(f'    <li><h3>{E(Lx(a))}</h3><p>{E(Lx(b))}</p></li>' for a, b in x['steps']), 'gallery': gallery, 'aerial': aerial, 'town': E(town),
        'faq': '\n'.join(f'    <details><summary>{T(q)}</summary><p>{T(a)}</p></details>' for q, a in faqs),
        'q_cls': ' bg' if night else '',
        'q_bg': (f'  <div class="q-bg" aria-hidden="true"><img src="{night[0]}" alt="" loading="lazy"><video muted loop playsinline preload="none" data-src="{night[1]}"></video></div>\n' if night else ''),
        'q_h2': T(cp['q']), 'chips': '\n'.join(f'    <a class="chip" href="{base}contact/?j={enc(s["name"])}">{E(s["name"])}</a>' for s in svc),
        'sub': E(c['sub']), 'svc_links': ''.join(f'<li><a href="{base}services/{s["slug"]}/">{E(s["name"])}</a></li>' for s in c['services']),
        'town_state': E(x['town_state']), 'extra_li': extra_li,
        'base_note': 'Sample photos shown until your own are added.' if c['stock'] else 'Photos and reviews are from this business&#39;s Google profile.',
    }
    # A business that isn't a trade and has its own photos opens on its own photo (hero_photo in gen.py), not on our sample film.
    sc = None if key == GENERAL and x.get('raw_ph') else SCROLL.get(film)
    v['_sc'] = bool(sc)
    if sc:
        v.update(sf=film + 's/', sfn=str(sc['n']), sfnm=str(sc['nm']), sfsecs=sc['secs'], at2=sc['at'][0], at3=sc['at'][1], at4=sc['at'][2])
        for i in range(4):
            v['t%d' % (i + 1)] = E(ticks[i])
            v['s%dh' % (i + 1)], v['s%dp' % (i + 1)] = E(stages[i][0]), E(stages[i][1])
    v['_simg'], v['_vids'] = simg, [ex['svc'][i][1] if ex.get('svc') and i < len(ex['svc']) else '' for i in range(len(svc))]
    return v


def pages(c, key, pk, x):
    """Every page of a demo, by path: the home page and the inner pages. x as for slots(), plus urg [when options], mapq, noun."""
    v = slots(c, key, pk, x)
    Lx = c.get('L') or (lambda s: s)
    au = c.get('m', 'AU') == 'AU'
    P = INNER if au else {k: loc_template(Lx, t) for k, t in INNER.items()}
    base, town, name, svc = c['base'], c['town'], c['name'], c['services'][:5]
    simg, vids, quotes = v['_simg'], v['_vids'], x['quotes']
    tpl = TEMPLATE_F if v['_sc'] else TEMPLATE
    out = {'': fill(tpl if au else loc_template(Lx, tpl), v)}
    pg = lambda part, title, desc, extra: fill(P['head'] + '<main>\n' + P[part] + '</main>' + P['tail'], dict(v, title=E(title), desc=E(desc), **extra))
    th = lambda i: f'<img class="th" src="{E(simg[i])}" alt="" loading="lazy">' if simg[i] else ''
    fig = lambda n, t: f'<figure><blockquote>{E(t)}</blockquote><figcaption>{E(n or "Google review")}</figcaption></figure>'
    rows_inc = '\n'.join(
        f'    <a class="row" href="{base}services/{s["slug"]}/" data-img="{i}">{th(i)}<h3>{E(s["name"])}</h3><div class="rw"><p>{E(s["blurb"])}</p>'
        + ('<ul>' + ''.join(f'<li>{E(z)}</li>' for z in s['inc']) + '</ul>' if s.get('inc') else '') + f'</div><span class="ar">{ARROW}</span></a>' for i, s in enumerate(svc))
    out['services/'] = pg('services', f'Services | {name}, {x["noun"]} in {town}', c['sub'], dict(rows_inc=rows_inc))
    for i, s in enumerate(svc):
        media = (f'<img src="{E(simg[i])}" alt="{E(s["name"])}">' if simg[i] else '') + (VID % vids[i] if simg[i] and vids[i] else '')
        inc = ''
        if s.get('inc'):
            inc = ('<section class="inc"><div class="w">\n  <h2>' + E(Lx('What you get')) + '</h2>\n  <div><ul>' + ''.join(f'<li>{E(z)}</li>' for z in s['inc']) + '</ul>\n  <p>'
                   + E(Lx("Not sure it's what you need? Ring us and tell us what's going on. We'll tell you straight.")) + f' <a href="tel:{c["tel"]}">{E(c["phone"])}</a></p></div>\n</div></section>\n\n')
        sq = ''
        if quotes:
            sq = '<section class="rv"><div class="w"><div class="rv-h"><h2>' + E(Lx('What customers say')) + '</h2></div><div class="rv-l">' + ''.join(fig(n, t[:260] + ('…' if len(t) > 260 else '')) for n, t in quotes[:2]) + f'</div><a class="b o" href="{base}reviews/">' + E(Lx('All reviews')) + '</a></div></section>\n\n'
        others = '\n'.join(f'    <a class="row" href="{base}services/{o["slug"]}/">{th(k)}<h3>{E(o["name"])}</h3><p>{E(o["blurb"])}</p><span class="ar">{ARROW}</span></a>' for k, o in enumerate(svc) if k != i)
        out[f'services/{s["slug"]}/'] = pg('service', f'{s["name"]} in {town} | {name}', s['blurb'],
                                           dict(s_name=E(s['name']), s_blurb=E(s['blurb']), s_enc=enc(s['name']), s_media=media, s_inc=inc, s_quotes=sq, s_others=others))
    facts = []
    if c['rating']: facts.append((f'{c["rating"]:.1f}', E(Lx('on Google, from')) + f' {c["reviews"]} ' + E(Lx('reviews'))))
    facts.append((E(town), E(Lx('and surrounds'))))
    if c.get('lic'): facts.append((E(c['lic'].split(' ')[-1]), E(' '.join(c['lic'].split(' ')[:-1]))))
    li = lambda a, b: f'<li><b>{a}</b><span>{b}</span></li>'
    out['about/'] = pg('about', f'About | {name}, {x["noun"]} in {town}', f'{name}, {x["noun"]} in {town}.',
                       dict(noun=('an ' if x['noun'][:1].lower() in 'aeiou' else 'a ') + E(x['noun']), facts=''.join(li(a, b) for a, b in facts), gallery_top=v['gallery'].replace('<section class="gl">', '<section class="gl top">')))
    if c['rating']: rv_h1, rv_lede = f'{c["rating"]:.1f} ' + E(Lx('on Google')), E(Lx('From')) + f' {c["reviews"]} ' + E(Lx("reviews. Here's some of what people wrote."))
    elif quotes: rv_h1, rv_lede = E(Lx('What customers say')), E(Lx('Straight from their Google reviews.'))
    else: rv_h1, rv_lede = E(Lx('Reviews')), E(Lx("This is a preview. Once the site's live, your Google rating and reviews show up here by themselves."))
    rv_body = ''
    if quotes:
        rv_body = ('<section class="rv all"><div class="w"><div class="rv-l">' + ''.join(fig(n, t) for n, t in quotes)
                   + f'</div><a class="b o" target="_blank" rel="noopener" href="https://www.google.com/maps?q={x["mapq"]}">' + E(Lx('Read them all on Google')) + '</a></div></section>\n\n')
    out['reviews/'] = pg('reviews', f'Reviews | {name}, {x["noun"]} in {town}', f'What customers say about {name}.', dict(rv_h1=rv_h1, rv_lede=rv_lede, rv_body=rv_body))
    chip = lambda n, val, on: f'<label class="chip"><input type="radio" name="{n}" value="{E(val)}"{" checked" if on else ""}><span>{E(val)}</span></label>'
    ct = [li(E(town), E(Lx('and surrounds')))]
    if c.get('lic'): ct.append(li(E(c['lic'].split(' ')[-1]), E(' '.join(c['lic'].split(' ')[:-1]))))
    if c.get('email'): ct.append(f'<li><b><a href="mailto:{E(c["email"])}">{E(c["email"])}</a></b><span>Email</span></li>')
    out['contact/'] = pg('contact', f'Contact | {name}, {x["noun"]} in {town}', f'Ring {name} on {c["phone"]} or send a message.',
                         dict(ct_facts=''.join(ct), f_svc=''.join(chip('j', s['name'], False) for s in svc), f_when=''.join(chip('u', Lx(u), k == 1) for k, u in enumerate(x['urg'])), mapq=x['mapq']))
    return out
