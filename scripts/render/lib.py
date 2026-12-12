"""Procedural studio-photography toolkit for Blender (bpy).

Builds simple product geometry (lathe vessels, handles, boxes, cylinders),
physically based materials and a soft studio setup, then renders 4:5 product
shots. Used by render_products.py to generate the storefront imagery.
"""
import math
import os

import bpy  # noqa: I001 (bpy must load before bmesh)
import bmesh
from mathutils import Vector

# ---------------------------------------------------------------- scene setup

BACKDROP = (0.80, 0.755, 0.69, 1.0)


def reset(samples=48, res=(960, 1200)):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    cy = sc.cycles
    cy.device = "CPU"
    cy.samples = samples
    cy.use_adaptive_sampling = True
    cy.adaptive_threshold = 0.03
    cy.use_denoising = True
    cy.max_bounces = 14
    cy.diffuse_bounces = 3
    cy.glossy_bounces = 4
    cy.transmission_bounces = 14
    cy.transparent_max_bounces = 14
    cy.caustics_reflective = False
    cy.caustics_refractive = False
    cy.sample_clamp_indirect = 8
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGB"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.exposure = 0.0
    world = bpy.data.worlds.new("world")
    sc.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.92, 0.9, 0.87, 1)
    bg.inputs["Strength"].default_value = 0.55
    return sc


def link(ob):
    bpy.context.scene.collection.objects.link(ob)
    return ob


def mesh_object(name, verts, faces, smooth=True):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.validate()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=math.radians(42))
    ob = bpy.data.objects.new(name, me)
    return link(ob)


def bm_object(name, bm, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return link(bpy.data.objects.new(name, me))


def assign(ob, mat):
    ob.data.materials.clear()
    ob.data.materials.append(mat)
    return ob


def subsurf(ob, levels=2):
    m = ob.modifiers.new("subsurf", "SUBSURF")
    m.levels = min(levels, 2)
    m.render_levels = levels
    return ob


def bevel(ob, width, segments=4):
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width = width
    m.segments = segments
    m.limit_method = "ANGLE"
    return ob


# ----------------------------------------------------------------- geometry

def catmull(points, per_seg=8):
    """Smooth an open polyline of 2D points with Catmull-Rom."""
    if len(points) < 3:
        return list(points)
    pts = [points[0]] + list(points) + [points[-1]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = (Vector(pts[i - 1]), Vector(pts[i]), Vector(pts[i + 1]), Vector(pts[i + 2]))
        for s in range(per_seg):
            t = s / per_seg
            t2, t3 = t * t, t * t * t
            v = 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
            out.append((v.x, v.y))
    out.append(tuple(points[-1]))
    return out


def lathe(name, profile, steps=128, rmod=None, smooth=True):
    """Revolve a 2D (r, z) profile around Z. Points with r == 0 become poles.

    rmod(theta, z) optionally returns a radius multiplier (fluting, ripples).
    """
    verts, faces, rings = [], [], []
    for r, z in profile:
        if r <= 1e-5:
            verts.append((0.0, 0.0, z))
            rings.append([len(verts) - 1])
        else:
            ring = []
            for j in range(steps):
                th = 2 * math.pi * j / steps
                rr = r * (rmod(th, z) if rmod else 1.0)
                verts.append((rr * math.cos(th), rr * math.sin(th), z))
                ring.append(len(verts) - 1)
            rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            for j in range(steps):
                faces.append((a[0], b[j], b[(j + 1) % steps]))
        elif len(b) == 1:
            for j in range(steps):
                faces.append((a[j], b[0], a[(j + 1) % steps]))
        else:
            for j in range(steps):
                k = (j + 1) % steps
                faces.append((a[j], b[j], b[k], a[k]))
    ob = mesh_object(name, verts, faces, True)  # `smooth` kept for call-site readability
    # Faces were wound for an outward normal on an upward profile; let Blender fix any.
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(ob.data)
    bm.free()
    return ob


def vessel_profile(outer, wall, base=None, rim_steps=6, smooth=True):
    """Closed lathe profile for a hollow vessel.

    outer: list of (r, z) control points from the bottom centre (r=0) up to the rim.
    The inner wall is an inward normal offset; the rim is rounded.
    """
    o = catmull(outer, 10) if smooth else list(outer)
    base = wall * 1.4 if base is None else base
    inner = []
    for i in range(len(o)):
        p_prev = Vector(o[max(i - 1, 0)])
        p_next = Vector(o[min(i + 1, len(o) - 1)])
        t = (p_next - p_prev)
        if t.length == 0:
            continue
        t.normalize()
        n = Vector((-t.y, t.x))
        p = Vector(o[i]) + n * wall
        inner.append((p.x, p.y))
    # keep only inner points above the base and away from the axis
    inner = [(r, z) for r, z in inner if z > base and r > wall * 0.25]
    rim_o = Vector(o[-1])
    rim_i = Vector(inner[-1]) if inner else Vector((o[-1][0] - wall, o[-1][1]))
    mid = (rim_o + rim_i) / 2
    rad = (rim_o - rim_i).length / 2
    arc = []
    start = math.atan2(rim_o.y - mid.y, rim_o.x - mid.x)
    for k in range(1, rim_steps):
        a = start + math.pi * k / rim_steps
        arc.append((mid.x + rad * math.cos(a), mid.y + rad * math.sin(a)))
    # inner floor: flatten to the base
    inner_rev = list(reversed(inner))
    floor_r = inner_rev[-1][0] if inner_rev else 0
    tail = [(floor_r * 0.6, base), (0.0, base)]
    return o + arc + inner_rev + tail


def solid_profile(outer, smooth=True):
    o = catmull(outer, 10) if smooth else list(outer)
    return o


def tube_curve(name, points, radius, mat=None, resolution=6, smooth_pts=True):
    pts = catmull(points, 10) if smooth_pts else points
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = resolution
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        x, z = p[0], p[1]
        y = p[2] if len(p) > 2 else 0.0
        sp.points[i].co = (x, y, z, 1)
    ob = link(bpy.data.objects.new(name, cu))
    if mat:
        cu.materials.append(mat)
    return ob


def tube3d(name, pts3, radius, mat=None, resolution=6):
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = radius
    cu.bevel_resolution = resolution
    cu.use_fill_caps = True
    sp = cu.splines.new("POLY")
    sp.points.add(len(pts3) - 1)
    for i, p in enumerate(pts3):
        sp.points[i].co = (p[0], p[1], p[2], 1)
    ob = link(bpy.data.objects.new(name, cu))
    if mat:
        cu.materials.append(mat)
    return ob


def box(name, size, loc=(0, 0, 0), bevel_w=0.0, segments=4):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    ob = bm_object(name, bm, smooth=False)
    ob.location = loc
    if bevel_w:
        bevel(ob, bevel_w, segments)
        ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons))
        ob.modifiers.new("wn", "WEIGHTED_NORMAL")
    return ob


def cylinder(name, r, h, loc=(0, 0, 0), r2=None, segments=96, bevel_w=0.0, bseg=4):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments,
                          radius1=r, radius2=r if r2 is None else r2, depth=h)
    ob = bm_object(name, bm, smooth=False)
    ob.location = (loc[0], loc[1], loc[2] + h / 2)
    if bevel_w:
        bevel(ob, bevel_w, bseg)
    for p in ob.data.polygons:
        p.use_smooth = True
    ob.data.polygons.foreach_set("use_smooth", [True] * len(ob.data.polygons))
    ob.modifiers.new("wn", "WEIGHTED_NORMAL")
    return ob


def sphere(name, r, loc=(0, 0, 0), segments=64, rings=32):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=r)
    ob = bm_object(name, bm)
    ob.location = loc
    return ob


def rounded_rect(name, w, d, h, radius, loc=(0, 0, 0), seg=12):
    """Extruded rounded rectangle slab (boards, trays, tabletops)."""
    pts = []
    corners = [(w / 2 - radius, d / 2 - radius, 0), (-w / 2 + radius, d / 2 - radius, 90),
               (-w / 2 + radius, -d / 2 + radius, 180), (w / 2 - radius, -d / 2 + radius, 270)]
    for cx, cy, a0 in corners:
        for k in range(seg + 1):
            a = math.radians(a0 + 90 * k / seg)
            pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    bm = bmesh.new()
    bottom = [bm.verts.new((x, y, 0)) for x, y in pts]
    f = bm.faces.new(bottom)
    res = bmesh.ops.extrude_face_region(bm, geom=[f])
    top = [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, verts=top, vec=(0, 0, h))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    ob = bm_object(name, bm, smooth=False)
    ob.location = loc
    return ob


def place(obs, loc=(0, 0, 0), rot_z=0.0, scale=1.0):
    """Parent a list of objects under an empty for easy placement."""
    e = bpy.data.objects.new("group", None)
    link(e)
    for o in obs:
        o.parent = e
    e.location = loc
    e.rotation_euler = (0, 0, rot_z)
    e.scale = (scale, scale, scale)
    return e


# ----------------------------------------------------------------- materials

def _bsdf(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    return m, nt, nt.nodes["Principled BSDF"]


def _bump(nt, bsdf, height_socket, strength):
    b = nt.nodes.new("ShaderNodeBump")
    b.inputs["Strength"].default_value = strength
    nt.links.new(height_socket, b.inputs["Height"])
    nt.links.new(b.outputs["Normal"], bsdf.inputs["Normal"])
    return b


def _noise(nt, scale, detail=6, rough=0.55, coord="Object"):
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    n.inputs["Roughness"].default_value = rough
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs[coord], n.inputs["Vector"])
    return n


def glaze(color, rough=0.35, coat=0.25, ripple=0.06, speckle=0.0, speck_color=(0.12, 0.1, 0.08), variation=0.06):
    """Ceramic glaze: subtle colour variation, hand-made surface ripple, optional speckles."""
    m, nt, b = _bsdf("glaze")
    b.inputs["Roughness"].default_value = rough
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = 0.2
    col = nt.nodes.new("ShaderNodeRGB")
    col.outputs[0].default_value = (*color[:3], 1)
    # large scale tonal variation
    n = _noise(nt, 3.0, 4, 0.5)
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    hsv.inputs["Value"].default_value = 1.0
    mapr = nt.nodes.new("ShaderNodeMapRange")
    mapr.inputs["To Min"].default_value = 1 - variation
    mapr.inputs["To Max"].default_value = 1 + variation
    nt.links.new(n.outputs["Fac"], mapr.inputs["Value"])
    nt.links.new(mapr.outputs["Result"], hsv.inputs["Value"])
    nt.links.new(col.outputs[0], hsv.inputs["Color"])
    base = hsv.outputs["Color"]
    if speckle > 0:
        vor = nt.nodes.new("ShaderNodeTexVoronoi")
        vor.inputs["Scale"].default_value = 90
        vor.inputs["Randomness"].default_value = 1
        tc = nt.nodes.new("ShaderNodeTexCoord")
        nt.links.new(tc.outputs["Object"], vor.inputs["Vector"])
        mr = nt.nodes.new("ShaderNodeMapRange")
        mr.inputs["From Min"].default_value = 0.0
        mr.inputs["From Max"].default_value = speckle
        mr.inputs["To Min"].default_value = 1.0
        mr.inputs["To Max"].default_value = 0.0
        mr.clamp = True
        nt.links.new(vor.outputs["Distance"], mr.inputs["Value"])
        mix = nt.nodes.new("ShaderNodeMix")
        mix.data_type = "RGBA"
        nt.links.new(mr.outputs["Result"], mix.inputs["Factor"])
        nt.links.new(base, mix.inputs[6])
        mix.inputs[7].default_value = (*speck_color, 1)
        base = mix.outputs[2]
    nt.links.new(base, b.inputs["Base Color"])
    if ripple:
        n2 = _noise(nt, 18, 8, 0.6)
        _bump(nt, b, n2.outputs["Fac"], ripple)
    return m


def matte_clay(color, rough=0.85, grain=0.25):
    m, nt, b = _bsdf("clay")
    b.inputs["Roughness"].default_value = rough
    col = nt.nodes.new("ShaderNodeRGB")
    col.outputs[0].default_value = (*color[:3], 1)
    n = _noise(nt, 6, 6, 0.6)
    mapr = nt.nodes.new("ShaderNodeMapRange")
    mapr.inputs["To Min"].default_value = 0.9
    mapr.inputs["To Max"].default_value = 1.08
    nt.links.new(n.outputs["Fac"], mapr.inputs["Value"])
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    nt.links.new(mapr.outputs["Result"], hsv.inputs["Value"])
    nt.links.new(col.outputs[0], hsv.inputs["Color"])
    nt.links.new(hsv.outputs["Color"], b.inputs["Base Color"])
    n2 = _noise(nt, 140, 4, 0.7)
    _bump(nt, b, n2.outputs["Fac"], grain)
    return m


def metal(color, rough=0.25, brushed=0.0):
    m, nt, b = _bsdf("metal")
    b.inputs["Base Color"].default_value = (*color[:3], 1)
    b.inputs["Metallic"].default_value = 1.0
    n = _noise(nt, 12, 6, 0.6)
    mapr = nt.nodes.new("ShaderNodeMapRange")
    mapr.inputs["To Min"].default_value = rough * 0.75
    mapr.inputs["To Max"].default_value = rough * 1.3
    nt.links.new(n.outputs["Fac"], mapr.inputs["Value"])
    nt.links.new(mapr.outputs["Result"], b.inputs["Roughness"])
    if brushed:
        b.inputs["Anisotropic"].default_value = brushed
    return m


def painted(color, rough=0.5):
    m, nt, b = _bsdf("paint")
    b.inputs["Base Color"].default_value = (*color[:3], 1)
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = 0.2
    return m


def glass(tint=(1, 1, 1), rough=0.0, ior=1.47, frost=False):
    m, nt, b = _bsdf("glass")
    b.inputs["Base Color"].default_value = (*tint[:3], 1)
    b.inputs["Transmission Weight"].default_value = 1.0
    b.inputs["Roughness"].default_value = rough
    b.inputs["IOR"].default_value = ior
    if frost:
        b.inputs["Roughness"].default_value = 0.35
    return m


def liquid(color, ior=1.33):
    m, nt, b = _bsdf("liquid")
    b.inputs["Base Color"].default_value = (*color[:3], 1)
    b.inputs["Transmission Weight"].default_value = 1.0
    b.inputs["Roughness"].default_value = 0.0
    b.inputs["IOR"].default_value = ior
    return m


def wax(color=(0.93, 0.89, 0.8)):
    m, nt, b = _bsdf("wax")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Subsurface Weight"].default_value = 0.6
    b.inputs["Subsurface Radius"].default_value = (0.6, 0.4, 0.25)
    b.inputs["Subsurface Scale"].default_value = 0.05
    b.inputs["Roughness"].default_value = 0.45
    return m


def emission(color=(1, 0.8, 0.55), strength=20):
    m = bpy.data.materials.new("emit")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.remove(nt.nodes["Principled BSDF"])
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs["Color"].default_value = (*color, 1)
    e.inputs["Strength"].default_value = strength
    nt.links.new(e.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    return m


def fabric(color, translucency=0.45, weave=0.15):
    """Linen-like material that glows when lit from behind (lamp shades)."""
    m = bpy.data.materials.new("fabric")
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = 0.9
    b.inputs["Sheen Weight"].default_value = 0.3
    tr = nt.nodes.new("ShaderNodeBsdfTranslucent")
    tr.inputs["Color"].default_value = (*color, 1)
    mix = nt.nodes.new("ShaderNodeMixShader")
    mix.inputs["Fac"].default_value = translucency
    nt.links.new(b.outputs[0], mix.inputs[1])
    nt.links.new(tr.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
    w = nt.nodes.new("ShaderNodeTexWave")
    w.inputs["Scale"].default_value = 160
    w.inputs["Distortion"].default_value = 2
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    _bump(nt, b, w.outputs["Fac"], weave)
    return m


def opal(color=(1, 0.98, 0.95), strength=0.0):
    m, nt, b = _bsdf("opal")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Subsurface Weight"].default_value = 1.0
    b.inputs["Subsurface Radius"].default_value = (1, 0.9, 0.8)
    b.inputs["Subsurface Scale"].default_value = 0.3
    b.inputs["Roughness"].default_value = 0.15
    b.inputs["Coat Weight"].default_value = 0.6
    if strength:
        b.inputs["Emission Color"].default_value = (*color, 1)
        b.inputs["Emission Strength"].default_value = strength
    return m


def wood(light, dark, rough=0.55, scale=3.0, axis="X", stretch=8.0):
    """Wood grain: stretched, distorted bands plus pores."""
    m, nt, b = _bsdf("wood")
    b.inputs["Roughness"].default_value = rough
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    sx = {"X": (1 / stretch, 1, 1), "Y": (1, 1 / stretch, 1), "Z": (1, 1, 1 / stretch)}[axis]
    mp.inputs["Scale"].default_value = sx
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 10
    n.inputs["Roughness"].default_value = 0.6
    n.inputs["Distortion"].default_value = 0.3
    nt.links.new(mp.outputs["Vector"], n.inputs["Vector"])
    w = nt.nodes.new("ShaderNodeTexWave")
    w.wave_type = "BANDS"
    w.bands_direction = "Y"
    w.inputs["Scale"].default_value = scale * 0.3
    w.inputs["Distortion"].default_value = 14
    w.inputs["Detail Scale"].default_value = 2.0
    w.inputs["Detail"].default_value = 4
    nt.links.new(mp.outputs["Vector"], w.inputs["Vector"])
    mix_f = nt.nodes.new("ShaderNodeMath")
    mix_f.operation = "MULTIPLY_ADD"
    mix_f.inputs[1].default_value = 0.6
    nt.links.new(w.outputs["Fac"], mix_f.inputs[0])
    nt.links.new(n.outputs["Fac"], mix_f.inputs[2])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.35
    ramp.color_ramp.elements[0].color = (*dark, 1)
    ramp.color_ramp.elements[1].position = 1.0
    ramp.color_ramp.elements[1].color = (*light, 1)
    nt.links.new(mix_f.outputs[0], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], b.inputs["Base Color"])
    _bump(nt, b, mix_f.outputs[0], 0.04)
    return m


def stone(base, vein, vein_amt=0.5, rough=0.3, scale=1.5, pits=0.0):
    """Marble / travertine style stone with veining and optional pits."""
    m, nt, b = _bsdf("stone")
    b.inputs["Roughness"].default_value = rough
    tc = nt.nodes.new("ShaderNodeTexCoord")
    n = nt.nodes.new("ShaderNodeTexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 12
    n.inputs["Roughness"].default_value = 0.65
    n.inputs["Distortion"].default_value = 1.5
    nt.links.new(tc.outputs["Object"], n.inputs["Vector"])
    w = nt.nodes.new("ShaderNodeTexWave")
    w.inputs["Scale"].default_value = scale * 0.35
    w.inputs["Distortion"].default_value = 7
    w.inputs["Detail"].default_value = 8
    w.inputs["Detail Roughness"].default_value = 0.7
    nt.links.new(tc.outputs["Object"], w.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    e0, e1 = ramp.color_ramp.elements
    e0.position, e0.color = 0.0, (*vein, 1)
    e1.position, e1.color = 0.02 + 0.07 * vein_amt, (*base, 1)
    nt.links.new(w.outputs["Fac"], ramp.inputs["Fac"])
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.92
    mr.inputs["To Max"].default_value = 1.06
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    nt.links.new(mr.outputs["Result"], hsv.inputs["Value"])
    nt.links.new(ramp.outputs["Color"], hsv.inputs["Color"])
    nt.links.new(hsv.outputs["Color"], b.inputs["Base Color"])
    if pits:
        v = nt.nodes.new("ShaderNodeTexVoronoi")
        v.inputs["Scale"].default_value = 40
        nt.links.new(tc.outputs["Object"], v.inputs["Vector"])
        _bump(nt, b, v.outputs["Distance"], pits)
    return m


def paper_label(image_path, base=(0.93, 0.91, 0.86)):
    """Cylindrically projected printed label."""
    m, nt, b = _bsdf("label")
    b.inputs["Roughness"].default_value = 0.8
    img = bpy.data.images.load(image_path)
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "CLIP"
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["UV"], tex.inputs["Vector"])
    nt.links.new(tex.outputs["Color"], b.inputs["Base Color"])
    return m


def label_band(name, r, z0, h, image_path, arc_deg=110, segments=64):
    """A thin curved band facing -Y with UVs spanning the printed label image."""
    verts, faces, uvs = [], [], []
    a0 = math.radians(-90 - arc_deg / 2)
    for i in range(segments + 1):
        a = a0 + math.radians(arc_deg) * i / segments
        verts.append((r * math.cos(a), r * math.sin(a), z0))
        verts.append((r * math.cos(a), r * math.sin(a), z0 + h))
    for i in range(segments):
        faces.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            seg = vi // 2
            uvl.data[li].uv = (seg / segments, vi % 2)
        poly.use_smooth = True
    ob = link(bpy.data.objects.new(name, me))
    assign(ob, paper_label(image_path))
    return ob


# ------------------------------------------------------------ studio / camera

def backdrop(color=BACKDROP, wall_y=6.0, radius=5.0, width=60.0, height=30.0, depth=40.0):
    """Seamless paper sweep: floor curving up into a back wall."""
    pts = []
    n_floor = 20
    for i in range(n_floor):
        pts.append((-depth + (depth + wall_y - radius) * i / n_floor, 0.0))
    for i in range(25):
        a = (math.pi / 2) * i / 24
        pts.append((wall_y - radius + radius * math.sin(a), radius - radius * math.cos(a)))
    for i in range(1, 6):
        pts.append((wall_y, radius + (height - radius) * i / 5))
    verts, faces = [], []
    for y, z in pts:
        verts.append((-width / 2, y, z))
        verts.append((width / 2, y, z))
    for i in range(len(pts) - 1):
        faces.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    ob = mesh_object("backdrop", verts, faces)
    ob.location.z = -0.004  # avoid coplanar contact with glass bases
    m, nt, b = _bsdf("paper")
    b.inputs["Base Color"].default_value = color
    b.inputs["Roughness"].default_value = 0.95
    n = _noise(nt, 0.4, 3, 0.5)
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["To Min"].default_value = 0.96
    mr.inputs["To Max"].default_value = 1.03
    nt.links.new(n.outputs["Fac"], mr.inputs["Value"])
    hsv = nt.nodes.new("ShaderNodeHueSaturation")
    nt.links.new(mr.outputs["Result"], hsv.inputs["Value"])
    hsv.inputs["Color"].default_value = color
    nt.links.new(hsv.outputs["Color"], b.inputs["Base Color"])
    assign(ob, m)
    return ob


def area_light(name, loc, target, size, energy, color=(1.0, 0.96, 0.9), shape="RECTANGLE", size_y=None):
    l = bpy.data.lights.new(name, "AREA")
    l.shape = shape
    l.size = size
    if size_y:
        l.size_y = size_y
    l.energy = energy
    l.color = color
    o = link(bpy.data.objects.new(name, l))
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return o


def studio(s, center=(0, 0, 0), key=1.0, fill=1.0, rim=1.0):
    """Soft three-light setup scaled to subject size s."""
    c = Vector(center)
    k = (s / 2.4) ** 2
    area_light("key", c + Vector((-2.2 * s, -2.0 * s, 2.4 * s)), c, 2.2 * s, 520 * k * key)
    area_light("fill", c + Vector((2.8 * s, -2.4 * s, 1.0 * s)), c, 3.0 * s, 160 * k * fill, color=(0.95, 0.97, 1.0))
    area_light("rim", c + Vector((1.2 * s, 3.0 * s, 2.6 * s)), c, 1.2 * s, 220 * k * rim)
    area_light("top", c + Vector((0, -0.5 * s, 4.0 * s)), c, 3.0 * s, 120 * k)


def window_light(s, center=(0, 0, 0), energy=4.0, angle=(48, 0, 35)):
    """Sun through a window frame casting soft gobo shadows (lifestyle scenes)."""
    sun = bpy.data.lights.new("sun", "SUN")
    sun.energy = energy
    sun.angle = math.radians(2.0)
    sun.color = (1.0, 0.9, 0.78)
    o = link(bpy.data.objects.new("sun", sun))
    o.rotation_euler = tuple(math.radians(a) for a in angle)
    return o


def bounds(objs):
    """World-space bounding box of objects (evaluated, incl. modifiers/curves)."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        if o.type == "CURVE":
            r = o.data.bevel_depth
            pts = [o.matrix_world @ Vector(p.co[:3]) for sp in o.data.splines for p in sp.points]
            for w in pts:
                mn = Vector(map(min, mn, w - Vector((r, r, r))))
                mx = Vector(map(max, mx, w + Vector((r, r, r))))
            continue
        if o.type != "MESH":
            continue
        oe = o.evaluated_get(dg)
        for corner in oe.bound_box:
            w = oe.matrix_world @ Vector(corner)
            mn = Vector(map(min, mn, w))
            mx = Vector(map(max, mx, w))
    return mn, mx


def camera(target, dist, elev_deg, azim_deg=0.0, lens=70, shift_y=0.0):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    cam.sensor_fit = "VERTICAL"
    cam.sensor_height = 24
    cam.shift_y = shift_y
    co = link(bpy.data.objects.new("cam", cam))
    e = math.radians(elev_deg)
    a = math.radians(azim_deg)
    t = Vector(target)
    co.location = t + Vector((dist * math.cos(e) * math.sin(a), -dist * math.cos(e) * math.cos(a), dist * math.sin(e)))
    co.rotation_euler = (t - co.location).to_track_quat("-Z", "Y").to_euler()
    sc.camera = co
    return co


def frame(objs, elev=8.0, azim=0.0, fill=0.66, lens=70, focus=None, aspect=0.8):
    """Point a camera so the subject fills `fill` of the frame."""
    mn, mx = bounds(objs)
    c = (mn + mx) / 2
    if focus is not None:
        c = Vector(focus)
    h = mx.z - mn.z
    w = max(mx.x - mn.x, mx.y - mn.y)
    # projected extent: height dominates for tall items, width for wide ones
    proj_h = h * math.cos(math.radians(elev)) + w * math.sin(math.radians(elev)) * 0.6
    proj_w = w
    vfov = 2 * math.atan(12 / lens)
    need = max(proj_h, proj_w / aspect) / fill
    dist = (need / 2) / math.tan(vfov / 2) + w / 2
    return camera(c, dist, elev, azim, lens)


def clear_scene_cameras():
    for o in list(bpy.data.objects):
        if o.type == "CAMERA":
            bpy.data.objects.remove(o, do_unlink=True)


def render(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
