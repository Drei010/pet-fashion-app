"""Rebuild the original Mochi model with Blender 5.2 in background mode."""
import bpy
from math import sin, cos, pi, sqrt
from pathlib import Path
from mathutils import Matrix

output = Path(__file__).resolve().parents[1] / 'assets/pets/mochi.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24

# Coordinates below are glTF coordinates, with the nose facing +Z.
def xyz(x, y, z):
    return x, -z, y

arm = bpy.data.armatures.new('Corgi')
rig = bpy.data.objects.new('Mochi', arm)
scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT')

def bone(name, center, parent=None):
    b = arm.edit_bones.new(name)
    b.head = xyz(*center)
    b.tail = xyz(center[0], center[1] + .18, center[2])
    if parent:
        b.parent = arm.edit_bones[parent]

bone('Body', (0, .90, -.22))
bone('Head', (0, 1.33, .54), 'Body')
bone('Tail', (0, 1.05, -1.24), 'Body')
legs = []
for side, x in [('L', .395), ('R', -.395)]:
    bone('Ear'+side, (x*1.35, 2.02, .64), 'Head')
    for end, z in [('Front', .39), ('Back', -.94)]:
        name = end+side
        legs.append((name, x, z))
        bone(name, (x, .80, z), 'Body')
        bone(name+'Paw', (x, .26, z), name)
bpy.ops.object.mode_set(mode='OBJECT')

# Paint a UV atlas. The two large tiles hold the blaze and saddle markings.
colors = dict(ginger='F09540', toast='B45524', cream='FFF3D8', milk='FFFCF2',
              rose='F89983', lip='4C2721', cocoa='351E22', black='231923',
              glint='FFFFFF', tongue='FC6C79', cherry='EA4C38', hem='B83328',
              lemon='FFD14B', brow='FFD595', nose='37242A')
palette = {k: tuple((int(v[i:i+2],16)/255)**1.20 for i in (0,2,4)) for k,v in colors.items()}
swatches = list(colors)
image = bpy.data.images.new('MochiCoat', width=1024, height=512, alpha=False)
pixels = []
for j in range(512):
    for i in range(1024):
        if j >= 384:
            key = swatches[min(i//64,len(swatches)-1)]
            light = 1
        else:
            a = abs((i % 512)/511 - .5) * 2*pi
            h = sin((j/383 - .5)*pi)
            if i < 512:
                blaze = a < .14 + .57*max(0,.25-h) + .03*sin(8*h) and h < .91
                cheeks = h < -.06 - .115*min(1,a) + .035*cos(7*a) and a < 1.98
                key = 'cream' if blaze or cheeks else 'ginger'
            else:
                key = 'cream' if a < .88 + .13*cos(5*h) or h < -.46 else 'ginger'
            light = .78 + .21*(h+1)/2 + .015*sin(17*a + 4*h)*cos(h*29)
        r,g,b = palette[key]
        pixels.extend((r*light,g*light,b*light,1))
image.pixels.foreach_set(pixels)
image.pack()
material = bpy.data.materials.new('Mochi • honey and cream')
material.use_nodes = True
nodes = material.node_tree.nodes
tex = nodes.new('ShaderNodeTexImage')
tex.image = image
shader = nodes.get('Principled BSDF')
shader.inputs['Roughness'].default_value = .82
material.node_tree.links.new(tex.outputs['Color'], shader.inputs['Base Color'])

vertices, faces, uvs, weights = [], [], [], []

def surface(rows, segments, shade, joint):
    first = len(vertices)
    for j, (x,y,z,rx,rz) in enumerate(rows):
        for k in range(segments+1):
            u = k/segments
            a = (u-.5)*2*pi
            vertices.append(xyz(x+rx*sin(a),y,z+rz*cos(a)))
            if shade in ('face','saddle'):
                uvs.append(((3 + 505*u + (512 if shade == 'saddle' else 0))/1024,
                            (3 + 377*j/(len(rows)-1))/512))
            else:
                uvs.append(((swatches.index(shade)+.5)/16,.88))
            weights.append(joint(y) if callable(joint) else {joint:1})
            if k and j:
                p = first + j*(segments+1)+k
                faces.append((p-segments-2,p-segments-1,p,p-1))

def oval(center, size, shade, joint='Head', tilt=0, n=16):
    x,y,z = center
    rx,ry,rz = size
    rows = []
    for i in range(n//2+1):
        a = (i/(n//2)-.5)*pi
        rows.append((x+sin(a)*tilt, y+ry*sin(a), z, rx*cos(a), rz*cos(a)))
    surface(rows,n,shade,joint)

def finish(name):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices,[],faces)
    mesh.materials.append(material)
    uv = mesh.uv_layers.new()
    for loop in mesh.loops:
        uv.data[loop.index].uv = uvs[loop.vertex_index]
    for poly in mesh.polygons:
        poly.use_smooth = True
    obj = bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    obj.parent = rig
    if name == 'Hat':
        obj.parent_type = 'BONE'
        obj.parent_bone = 'Head'
        bpy.context.view_layer.update()
        obj.matrix_world = Matrix.Identity(4)
    else:
        for i, influences in enumerate(weights):
            for joint, amount in influences.items():
                group = obj.vertex_groups.get(joint) or obj.vertex_groups.new(name=joint)
                if amount > 0:
                    group.add([i],amount,'REPLACE')
        obj.modifiers.new('Skeleton','ARMATURE').object = rig
    for data in (vertices,faces,uvs,weights):
        data.clear()

oval((0,.90,-.25),(.692,.643,1.21),'saddle','Body',n=40)
oval((0,.85,.49),(.575,.601,.505),'cream','Body',n=24)
for joint,x,z in legs:
    def blend(y):
        t = min(1,max(0,(.38-y)*5))
        return {joint:1-t,joint+'Paw':t}
    oval((x,.57,z),(.237,.439,.26),'ginger',blend,n=20)
    oval((x,.25,z),(.229,.219,.25),'cream',blend,n=20)
    oval((x,.154,z+.052),(.237,.155,.295),'cream',joint+'Paw',n=20)
    for dx in (-.073,.073):
        oval((x+dx,.119,z+.328),(.008,.027,.008),'brow',joint+'Paw',n=10)

oval((0,1.12,-1.48),(.218,.224,.391),'ginger','Tail',n=20)
oval((0,1.26,-1.754),(.19,.237,.215),'cream','Tail',n=20)
oval((0,1.67,.70),(.932,.751,.789),'face',n=56)
for side,s in [('L',1),('R',-1)]:
    ear = 'Ear'+side
    for shade,dy,dz,f in [('ginger',0,0,1),('cream',.009,.079,.80),('rose',.052,.112,.62)]:
        rows = []
        for y, x, r in [(1.93,.531,.01),(2.04,.586,.246),(2.23,.686,.313),
                        (2.46,.799,.244),(2.65,.894,.151),(2.723,.939,.084),(2.75,.96,.001)]:
            rows.append((s*(.75+(x-.75)*f),2.33+(y-2.33)*f+dy,.605+dz,r*f,r*.56*f))
        surface(rows,22,shade,ear)
    oval((s*.403,1.739,1.395),(.141,.168,.09),'cocoa',n=24)
    oval((s*.404,1.757,1.423),(.121,.13,.072),'black',n=20)
    oval((s*.404-.032,1.818,1.489),(.042,.042,.024),'glint')
    oval((s*.404+.039,1.704,1.489),(.017,.017,.01),'milk',n=10)
    oval((s*.404,1.991,1.298),(.102,.05,.057),'brow',tilt=-.044*s)
    oval((s*.57,1.516,1.302),(.115,.048,.049),'rose',tilt=-s*.021)

# Open smile, rounded jowls and an overlapping tongue.
oval((0,1.361,1.438),(.255,.191,.087),'lip',n=28)
oval((0,1.264,1.528),(.127,.143,.055),'tongue',n=24)
oval((0,1.31,1.582),(.008,.036,.006),'cherry',n=10)
for s in (-1,1):
    oval((s*.165,1.483,1.444),(.245,.164,.148),'cream',n=30)
surface([(0,1.474,1.592,.008,.012),(0,1.51,1.595,.091,.065),
         (0,1.608,1.593,.165,.085),(0,1.664,1.589,.139,.076),
         (0,1.683,1.588,.01,.015)],28,'nose','Head')
oval((-.048,1.642,1.67),(.048,.014,.008),'cream',n=12)
finish('Coat')

# A separate bucket hat, attached directly to the head joint.
def hat(rows,shade):
    surface([(0,y,.705,r,r*1.13) for y,r in rows],40,shade,'Head')

hat([(2.204,.005),(2.20,.61),(2.215,.676),(2.25,.688),(2.29,.652),
     (2.37,.501),(2.588,.434),(2.651,.381),(2.67,.29),(2.673,.001)],'cherry')
hat([(2.218,.68),(2.238,.692),(2.248,.69)],'hem')
hat([(2.364,.516),(2.383,.506),(2.444,.487)],'lemon')
for i in range(6):
    a = i*pi/3
    oval((.093*sin(a),2.469+.093*cos(a),1.244-.027*cos(a)),(.064,.063,.036),'milk')
oval((0,2.469,1.284),(.061,.06,.034),'lemon')
finish('Hat')

# Poses are sampled into three independent clips. Paw counter-rotation
# keeps the foot level during stance, and the swing phase lifts the paw.
rig.animation_data_create()
for mode, frames in [('Idle',72),('Walk',24),('Play',24)]:
    action = bpy.data.actions.new(mode)
    rig.animation_data.action = action
    for frame in range(0,frames+1,2):
        u = frame/frames
        a = u*2*pi
        walk = mode == 'Walk'
        play = mode == 'Play'
        jump = max(0,1-((u-.45)/.32)**2) if play else 0
        bob = (.028*sin(2*a) if walk else .012*sin(a)) + .405*jump
        for b in rig.pose.bones:
            b.rotation_mode = 'XYZ'
            b.rotation_euler = (0,0,0)
            b.location = (0,0,0)
        body = rig.pose.bones['Body']
        body.location.y = bob
        body.rotation_euler.x = -.17*jump
        head = rig.pose.bones['Head']
        head.rotation_euler = (.048*sin(2*a)-.12*jump,.093*sin(a),.062*sin(a)+.18*jump)
        rig.pose.bones['Tail'].rotation_euler.y = .65*sin(a*(2 if walk else 5))
        for side,s in [('L',1),('R',-1)]:
            rig.pose.bones['Ear'+side].rotation_euler.z = s*(.07*sin(2*a)-.21*jump)
        for i,(name,x,z) in enumerate(legs):
            phase = a + [0,.50,1,1.50][i]*pi
            swing = .42*cos(phase) if walk else (.5 if z<0 else -.64)*jump
            lift = .145*max(0,sin(phase)) if walk else 0
            leg = rig.pose.bones[name]
            leg.rotation_euler.x = swing
            leg.location.y = lift - (bob-.405*jump) - .67*(1-cos(swing))
            rig.pose.bones[name+'Paw'].rotation_euler.x = -swing
        for b in rig.pose.bones:
            b.keyframe_insert(data_path='location',frame=frame)
            b.keyframe_insert(data_path='rotation_euler',frame=frame)
    track = rig.animation_data.nla_tracks.new()
    track.name = mode
    track.strips.new(mode,0,action)
    track.mute = True
    rig.animation_data.action = None
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(output),export_format='GLB',
    export_animation_mode='ACTIONS',export_force_sampling=True,export_image_format='AUTO')
