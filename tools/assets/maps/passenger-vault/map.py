"""Passenger vault: hundreds sleep on in the chasm racks, around one unbolted dark bay."""

# name: (material, base color, worn edge color)
FINISHES = {
    "ceramic": ("paint", 0xC6CFD2, 0x626E75),    # pale enamel on cryo pod shells and kerbs
    "enamel": ("paint", 0x9BAAB0, 0xC8D3D7),     # cover housings and consoles, a step lighter than the deck
    "glacier": ("paint", 0x7A8B92, 0xA6B5BC),    # calm moonlit glacier-slate deck plating
    "slate": ("paint", 0x56666E, 0x8F9EA6),      # bridge trusses, ribs and structural wall panels
    "petrol": ("paint", 0x355060, 0x86959F),     # cryo machinery, clamp bands and window rings
    "primer": ("paint", 0x5A666C, 0x99A3A9),     # structural frames and airlock bulkheads
    "console": ("paint", 0xD2CABB, 0x8E8575),    # warm ivory trim on the life-support console and north airlock
    "brass": ("paint", 0xC68A56, 0xFFE0A6),     # insulating bronze on release fittings
    "steel": ("metal", 0x8C949A, 0xC3CACE),      # bare steel rails, open C-clamps, bolts and ladder rungs
    "dark": ("metal", 0x343C42, 0x7A848A),       # deep rack channels, girders and cast shoes
    "rubber": ("soft", 0x171B1E, 0x2B3136),      # gaskets, dunnage mats, tires and dark recesses
    "hose": ("soft", 0x242B30, 0x3A4349),        # umbilical coolant hoses and cable bundles
    "pad": ("soft", 0x7A7E80, 0x939799),         # quilted cryo insulation inside cutaway walls
    "cloth": ("soft", 0xB8B2A4, 0xCAC4B8),       # medical pouch and folded drape on doctor's cart
    "tape": ("soft", 0xEFECE0, 0xEFECE0),        # doctor's white medical cloth tape
    "frost": ("paint", 0xD4E7F0, 0xE8F4FA),      # frost buildup on cold manifolds and window corners
    "hull": ("paint", 0x182128, 0x334049),       # outer ship ribs and deep chasm structure
    "resin": ("paint", 0x361A22, 0x5C333C),      # hardened brood resin sutures and capped stubs
    "life": ("glow", 0x5EE8FF, 0x5EE8FF),        # small sleeper life-status lens (matches Map 1 window)
    "screen": ("glow", 0x86EAFF, 0x86EAFF),      # calm biostasis telemetry readouts
    "amber": ("glow", 0xFFAE45, 0xFFAE45),       # the AI's camera eye lens
    "warm": ("glow", 0xFFB866, 0xFFB866),        # door status lens
    "beam": ("glow", 0xFFD08E, 0xFFD08E),        # console and north exit warm work lamps
    "brood": ("glow", 0x4A0D16, 0x4A0D16),       # faint ember deep inside a breached hatch
    "ice": ("glass", 0xC0E4F2, 0xC0E4F2),        # frosted pod face windows and vault glazing
}

PARTS = ["floor", "service", "pods", "chasm", "walls", "hatches", "props", "door", "winch"]

# Static deck shadows (plan x, y, height, source radius, reach, strength).
AREA_LIGHTS = [
    (344, 870, 142, 24, 642, 0.59),  # Lower tier, port refrigeration banks
    (752, 848, 142, 21, 573, 0.71),  # Starboard light over the empty clamp
    (560, 83, 141, 16, 317, 0.58),  # North return lamp
]
