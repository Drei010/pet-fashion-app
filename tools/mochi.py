"""Bake the six original or six editable FurBihis rigs in Blender background mode."""
import sys
import runpy
import bpy
from math import ceil, sin, cos, pi, sqrt
from pathlib import Path
from mathutils import Matrix, Vector

editable = '--editable' in sys.argv or '--faceted' in sys.argv

if __name__ == '__main__':
    for animal in ('dog', 'cat'):
        for body_type in ('compact', 'standard', 'tall'):
            runpy.run_path(__file__, init_globals={'species': animal, 'build': body_type})
    raise SystemExit(0)

cat = species == 'cat'
sx, sz, extra = {'compact': (1,1,0), 'standard': (.94,1.04,.17), 'tall': (.82,.95,.38)}[build]
if cat:
    sx *= .91
    sz *= .91
    extra += .06
key = f'{species}-{build}'
file = 'mochi' if key == 'dog-compact' else key
if editable:
    file = 'v2-'+key
output = Path(__file__).resolve().parents[1] / f'assets/pets/{file}.glb'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = 24

# Coordinates below are glTF coordinates, with the nose facing +Z.
def xyz(x, y, z):
    return x*sx, -z*sz, y + extra*min(1,max(0,(y-.30)/.45))

arm = bpy.data.armatures.new('Pet')
rig = bpy.data.objects.new(file, arm)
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
bone('anchor_head', (0,2.4,.705), 'Head')
bone('anchor_eyes', (0,1.77,1.54), 'Head')
bone('anchor_neck', (0,.85,.55), 'Body')
bone('anchor_back', (0,.9,-.33), 'Body')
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
              lemon='FFD14B', brow='FFD595', nose='37242A', gold='EF9524',
              lilac='A583EC', plum='7550B1', lilacLight='CFACFF', teal='14998B',
              ocean='175FAD', blue='50BCF0', navy='253450', pink='FB6391',
              wine='B63060', mint='6FDEC2', forest='077367', butter='FFE890')
palette = {k: tuple((int(v[i:i+2],16)/255)**1.20 for i in (0,2,4)) for k,v in colors.items()}
swatches = list(colors)
image = bpy.data.images.new('MochiCoat', width=1024, height=512, alpha=False)
pixels = []
for j in range(512):
    for i in range(1024):
        if j >= 384:
            key = swatches[min(i//64 + 16*((j-384)//64), len(swatches)-1)]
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

def surface(rows, segments, shade, joint='Head', shape=None):
    first = len(vertices)
    for j, (x,y,z,rx,rz) in enumerate(rows):
        for k in range(segments+1):
            u = k/segments
            a = (u-.5)*2*pi
            point = (x+rx*sin(a),y,z+rz*cos(a))
            vertices.append(xyz(*(shape(*point,a) if shape else point)))
            if shade in ('face','saddle'):
                uvs.append(((3 + 505*u + (512 if shade == 'saddle' else 0))/1024,
                            (3 + 377*j/(len(rows)-1))/512))
            else:
                index = swatches.index(shade)
                uvs.append(((index%16+.5)/16,(6.5+index//16)/8))
            weights.append(joint(y) if callable(joint) else {joint:1})
            if k and j:
                p = first + j*(segments+1)+k
                faces.append((p-segments-2,p-segments-1,p,p-1))

def oval(center, size, shade, joint='Head', tilt=0, n=16):
    x,y,z = center
    rx,ry,rz = size
    # Spend the extra rings on large silhouettes and eye close-ups. The
    # wardrobe shares this helper but retains its original tessellation.
    if building_coat:
        n = 80 if shade == 'face' else 64 if shade == 'saddle' else n + (8 if n >= 20 else 2)
    rows = []
    for i in range(n//2+1):
        a = (i/(n//2)-.5)*pi
        rows.append((x+sin(a)*tilt, y+ry*sin(a), z, rx*cos(a), rz*cos(a)))
    surface(rows,n,shade,joint)

pieces = []
building_coat = True

def finish(name, parent='Head'):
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
    if editable and name=='Coat':
        # Signed offsets in the bind pose. Leg height comes from the three
        # rigs, so the planted paws and the gait stay on their authored pivots.
        obj.shape_key_add(name='Basis')
        keys = {k:obj.shape_key_add(name=k,from_mix=False) for k in
                ['head','ears','muzzle','width','length','legs','tail']}
        for i,(x,nz,y) in enumerate(vertices):
            joint = next(iter(weights[i]))
            if joint.startswith('Ear') or joint=='Head':
                keys['head'].data[i].co.x += .12*x
                if joint.startswith('Ear'):
                    keys['ears'].data[i].co.z += .32*max(0,y-2.02-extra)
                elif abs(x)<.43*sx and y<1.70+extra:
                    keys['muzzle'].data[i].co.y -= .47*max(0,-nz-1.39*sz)
            elif joint=='Body':
                keys['width'].data[i].co.x += .105*x
                keys['length'].data[i].co.y += .085*(nz-.25*sz)
            elif joint=='Tail':
                keys['tail'].data[i].co.z += .25*(y-1.05-extra)
                keys['tail'].data[i].co.y += .24*(nz-1.24*sz)
                keys['length'].data[i].co.y += .085*.99*sz
            else:
                keys['legs'].data[i].co.x += .13*(x-(.395 if x>0 else -.395)*sx)
    if name != 'Coat':
        pieces.append(obj)
    garment = name in ('Hoodie','Sailor','Bee')
    if name != 'Coat' and not garment:
        obj.parent_type = 'BONE'
        obj.parent_bone = ('anchor_neck' if parent == 'Body' else
                           'anchor_eyes' if name in ('Round','Shades','Hearts') else 'anchor_head')
        bpy.context.view_layer.update()
        obj.matrix_world = Matrix.Identity(4)
    else:
        for i, influences in enumerate(weights):
            if garment:
                influences = {'anchor_back': 1}
            for joint, amount in influences.items():
                group = obj.vertex_groups.get(joint) or obj.vertex_groups.new(name=joint)
                if amount > 0:
                    group.add([i],amount,'REPLACE')
        obj.modifiers.new('Skeleton','ARMATURE').object = rig
    for data in (vertices,faces,uvs,weights):
        data.clear()

oval((0,.90,-.25),(.692,.643,1.21),'saddle','Body',n=40)
if editable:
    swatches.extend(['chest','tip'])
oval((0,.85,.49),(.575,.601,.505),'chest' if editable else 'cream','Body',n=24)
for joint,x,z in legs:
    def blend(y):
        t = min(1,max(0,(.38-y)*5))
        return {joint:1-t,joint+'Paw':t}
    oval((x,.57,z),(.237,.439,.26),'ginger',blend,n=20)
    oval((x,.25,z),(.229,.219,.25),'cream',blend,n=20)
    oval((x,.154,z+.052),(.237,.155,.295),'cream',joint+'Paw',n=20)
    for dx in (-.073,.073):
        oval((x+dx,.119,z+.328),(.008,.027,.008),'brow',joint+'Paw',n=10)

# Sweep a round frame along a path in the plane of the face.
def tube(path, radius, shade, closed=False, taper=0):
    points = [Vector(p) for p in path]
    rows = []
    for i,p in enumerate(points):
        prev = points[i-1] if closed or i else p
        after = points[(i+1)%len(points)] if closed or i+1<len(points) else p
        axis = (after-prev).normalized()
        u = axis.cross(Vector((0,0,1))).normalized()
        v = axis.cross(u)
        rows.append((p,u,v))
    if closed:
        rows.append(rows[0])
    def sweep(x,i,z,a):
        p,u,v = rows[i]
        return p + u*z + v*x
    widths = [radius * (1 - taper*i/(len(rows)-1)) for i in range(len(rows))]
    surface([(0,i,0,r,r) for i,r in enumerate(widths)],8,shade,shape=sweep)

if cat:
    surface([(0,1,-1.25,.01,.01),(0,1.12,-1.43,.135,.135),(0,1.28,-1.62,.138,.15),
             (.02,1.54,-1.75,.127,.127),(.08,1.82,-1.755,.12,.12),(.21,2.03,-1.72,.12,.12),
             (.35,2.14,-1.68,.115,.113),(.41,2.18,-1.67,.04,.04)],32,'ginger','Tail')
    oval((.42,2.14,-1.68),(.197,.115,.119),'tip' if editable else 'cream','Tail',tilt=.045,n=20)
else:
    oval((0,1.12,-1.48),(.218,.224,.391),'ginger','Tail',n=20)
    oval((0,1.26,-1.754),(.19,.237,.215),'tip' if editable else 'cream','Tail',n=20)
oval((0,1.67,.70),(.932,.751,.789),'face',n=56)
for side,s in [('L',1),('R',-1)]:
    ear = 'Ear'+side
    for shade,dy,dz,f in [('ginger',0,0,1),('cream',.009,.079,.80),('rose',.052,.112,.62)]:
        rows = []
        profile = [(1.93,.531,.01),(2.04,.586,.246),(2.23,.686,.313),
                        (2.46,.799,.244),(2.65,.894,.151),(2.723,.939,.084),(2.75,.96,.001)]
        if cat:
            profile = [(1.88,.59,.01),(2.04,.61,.32),(2.21,.68,.308),
                       (2.42,.764,.2),(2.68,.867,.044),(2.7,.874,.001)]
        for y,x,r in profile:
            rows.append((s*(.75+(x-.75)*f),2.33+(y-2.33)*f+dy,.605+dz,r*f,r*.56*f))
        surface(rows,36,shade,ear)
    if cat:
        oval((s*.403,1.739,1.395),(.174,.195,.095),'black',n=28)
        oval((s*.403,1.739,1.415),(.156,.17,.095),'mint',n=28)
        oval((s*.403,1.739,1.445),(.059,.147,.08),'black',n=24)
        oval((s*.404-.041,1.803,1.514),(.029,.029,.014),'glint')
        oval((s*.404+.024,1.69,1.519),(.012,.012,.008),'milk',n=10)
        for j in (-1.5,-.5,.5,1.5):
            tube([(s*(.18+.89*t),1.46+j*(.022+.092*t)-.074*t*t,1.519-.24*t*t)
                  for t in (0,.2,.4,.6,.8,1)],.006,'milk',taper=.88)
        continue
    oval((s*.403,1.739,1.395),(.141,.168,.09),'cocoa',n=24)
    oval((s*.404,1.757,1.423),(.121,.13,.072),'black',n=20)
    oval((s*.404-.032,1.818,1.489),(.042,.042,.024),'glint')
    oval((s*.404+.039,1.704,1.489),(.017,.017,.01),'milk',n=10)
    oval((s*.404,1.991,1.298),(.102,.05,.057),'brow',tilt=-.044*s)
    oval((s*.57,1.516,1.302),(.115,.048,.049),'rose',tilt=-s*.021)

if cat:
    for sign in (-1,1):
        oval((sign*.116,1.47,1.454),(.155,.108,.088),'cream',n=24)
        tube([(sign*x,y,1.545) for x,y in [(0,1.522),(0,1.47),(.048,1.43),
             (.102,1.427),(.154,1.46)]],.015,'lip')
    surface([(0,1.505,1.549,.012,.01),(0,1.59,1.55,.117,.05),
             (0,1.62,1.55,.084,.044),(0,1.627,1.55,.01,.01)],32,'nose')
else:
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
building_coat = False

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

# Ribbed knit cap and a scalloped gold crown.
hat([(2.22,.01),(2.22,.60),(2.44,.565),(2.59,.46),(2.69,.29),(2.73,.01)],'lilac')
hat([(2.20,.54),(2.21,.636),(2.24,.66),(2.36,.636),(2.39,.59),(2.39,.50)],'plum')
for k in range(24):
    a = 2*pi*k/24
    oval((.638*sin(a),2.296,.705+.722*cos(a)),(.037,.08,.037),'lilacLight',n=10)
oval((0,2.785,.705),(.169,.152,.17),'cream',n=20)
finish('Beanie')

surface([(0,2.24,.69,.42,.42),(0,2.52,.69,.48,.48),(0,2.53,.69,.53,.53),
         (0,2.24,.69,.465,.465)],60,'lemon',
        shape=lambda x,y,z,a:(x,y+.245*((1+cos(6*a))/2)**3 if y>2.4 else y,z))
hat([(2.244,.44),(2.27,.492),(2.34,.49),(2.36,.45)],'gold')
for k in range(6):
    a = k*pi/3
    oval((.507*sin(a),2.766,.69+.507*cos(a)),(.067,.067,.067),'butter',n=12)
    oval((.51*sin(a),2.48,.69+.51*cos(a)),(.078,.104,.078),'pink' if k%2==0 else 'teal')
finish('Crown')

angles = [k*pi/24 for k in range(48)]
for name,shade in [('Round','forest'),('Shades','ocean'),('Hearts','pink')]:
    for s in (-1,1):
        x = s*.403
        if name == 'Hearts':
            rim = [(x+.28*sin(a)**3,1.811+.016*(13*cos(a)-5*cos(2*a)-2*cos(3*a)-cos(4*a)),1.544)
                   for a in angles]
        else:
            rim = [(x+.254*sin(a),1.773+.232*cos(a),1.544) for a in angles]
        tube(rim,.04 if name=='Round' else .048,shade,True)
        tube([(s*.65,1.797,1.54),(s*.784,1.79,1.45),(s*.915,1.784,1.07),
              (s*.935,1.766,.8),(s*.939,1.692,.682)],.038,shade)
        oval((s*.691,1.796,1.557),(.038,.038,.024),'lemon',n=12)
        if name=='Shades':
            oval((x,1.773,1.541),(.249,.224,.039),'navy',n=28)
            oval((x-.063,1.837,1.583),(.028,.077,.011),'blue',tilt=.061,n=12)
            oval((x+.027,1.85,1.584),(.014,.044,.011),'milk',tilt=.035,n=10)
    tube([(-.182,1.776,1.54),(-.102,1.80,1.556),(0,1.83,1.579),
          (.102,1.80,1.556),(.182,1.776,1.54)],.035,shade)
    finish(name)

def collar(shade):
    surface([(0,.809,.374,.614,.61),(0,.825,.374,.651,.65),
             (0,.97,.374,.654,.655),(0,.988,.374,.619,.609)],48,shade)

collar('teal')
oval((0,.807,1.039),(.053,.078,.023),'gold')
oval((0,.706,1.063),(.135,.135,.032),'gold',n=24)
oval((0,.712,1.081),(.116,.116,.023),'lemon',n=24)
for x,y,r in [(0,.68,.046),(-.058,.733,.021),(0,.76,.022),(.058,.733,.021)]:
    oval((x,y,1.105),(r,r,.009),'toast',n=12)
finish('Tag','Body')

collar('wine')
for s in (-1,1):
    surface([(0,x,0,ry,rz) for x,ry,rz in
             [(.032,.05,.028),(.22,.154,.076),(.315,.178,.09),(.37,.14,.06),(.376,.01,.01)]],
            20,'cherry',shape=lambda x,y,z,a:(s*y,.813-s*x,1.041+z-.35*y*y))
    oval((s*.197,.83,1.107),(.085,.025,.015),'hem',tilt=s*.045)
oval((0,.816,1.095),(.104,.108,.092),'cherry')
finish('Bow','Body')

collar('ocean')
def bib(x,y,z,a):
    drop = max(0,1-abs(a)/1.38)*(.955-y)
    return x,.955-drop,z-.30*drop*drop

for bottom,top,shade in [(.455,.505,'ocean'),(.505,.563,'milk'),(.563,.925,'blue')]:
    surface([(0,y,.33,.665,.724) for y in (bottom,top)],52,shade,shape=bib)
for x,y in [(-.14,.79),(.14,.79),(0,.672)]:
    oval((x,y,1.041),(.029,.03,.015),'milk',n=10)
finish('Bandana','Body')

# The torso is an ellipsoid. Follow its cross-section along the spine.
def jacket(start,end,shade,pad=.034):
    rows = []
    steps = ceil((end-start)/.105)
    for i in range(steps+1):
        z = start+(end-start)*i/steps
        r = sqrt(1-((z+.25)/1.21)**2)
        rows.append((0,z,0,.692*r+pad,.643*r+pad))
    surface(rows,36,shade,shape=lambda x,y,z,a:(x,.90-z,y))

jacket(-1.17,.22,'teal')
jacket(-1.23,-1.12,'forest',.05)
jacket(-1.14,-1.09,'mint',.045)
jacket(.17,.32,'forest',.065)
oval((0,1.483,-.142),(.578,.206,.443),'mint',n=28)
oval((0,1.581,-.066),(.424,.122,.30),'forest',n=24)
for s in (-1,1):
    oval((s*.701,1.007,-.29),(.047,.164,.173),'mint')
    oval((s*.739,1.01,-.29),(.025,.091,.093),'butter')
finish('Hoodie','Body')

for i in range(9):
    jacket(-1.21+i*.16,-1.05+i*.16,'ocean' if i%2==0 else 'milk')
jacket(.22,.31,'navy',.058)
jacket(-1.24,-1.15,'navy',.055)
for s in (-1,1):
    oval((s*.704,1.04,-.268),(.046,.19,.19),'navy')
    oval((s*.747,1.04,-.268),(.029,.128,.128),'cherry')
    oval((s*.774,1.04,-.268),(.019,.064,.065),'milk')
finish('Sailor','Body')

for i in range(5):
    jacket(-1.20+i*.29,-.91+i*.29,'lemon' if i%2==0 else 'navy')
jacket(.222,.30,'gold',.055)
for s in (-1,1):
    oval((s*.255,1.681,-.746),(.155,.275,.336),'milk',tilt=s*.157,n=22)
    oval((s*.41,1.501,-.481),(.174,.168,.239),'cream',tilt=s*.106,n=18)
finish('Bee','Body')

# Poses are sampled into four independent clips. Paw counter-rotation
# keeps the foot level during stance, and the swing phase lifts the paw.
rig.animation_data_create()
for mode, frames in [('Idle',72),('Walk',24),('Sit',72),('Play',24)]:
    action = bpy.data.actions.new(mode)
    rig.animation_data.action = action
    for frame in range(0,frames+1,2):
        u = frame/frames
        a = u*2*pi
        sit = mode == 'Sit'
        pitch = .42 + extra*.48 if sit else 0
        walk = mode == 'Walk'
        play = mode == 'Play'
        jump = max(0,1-((u-.45)/.32)**2) if play else 0
        bob = (.028*sin(2*a) if walk else .012*sin(a)) + .405*jump
        for b in rig.pose.bones:
            b.rotation_mode = 'XYZ'
            b.rotation_euler = (0,0,0)
            b.location = (0,0,0)
        body = rig.pose.bones['Body']
        body.location.y = bob - (.21+extra*.55 if sit else 0)
        body.rotation_euler.x = -.17*jump - pitch
        head = rig.pose.bones['Head']
        head.rotation_euler = (pitch+.048*sin(2*a)-.12*jump,.093*sin(a),.062*sin(a)+.18*jump)
        rig.pose.bones['Tail'].rotation_euler.x = pitch
        rig.pose.bones['Tail'].rotation_euler.y = .65*sin(a*(2 if walk else 5))
        for side,s in [('L',1),('R',-1)]:
            rig.pose.bones['Ear'+side].rotation_euler.z = s*(.07*sin(2*a)-.21*jump)
        for i,(name,x,z) in enumerate(legs):
            phase = a + [0,.50,1,1.50][i]*pi
            swing = .42*cos(phase) if walk else (.5 if z<0 else -.64)*jump
            lift = .145*max(0,sin(phase)) if walk else 0
            leg = rig.pose.bones[name]
            if sit:
                swing = -1.24 if z < 0 else .08
            leg.rotation_euler.x = swing + pitch
            leg.location.y = lift - (bob-.405*jump) - (.54+extra)*(1-cos(swing))
            if sit:
                hip = .9+extra+body.location.y-.1*cos(pitch)+(z+.22)*sz*sin(pitch)
                drop = .26+(.54+extra)*cos(swing)-hip
                leg.location.y = drop*cos(pitch)
                leg.location.z = drop*sin(pitch)
            rig.pose.bones[name+'Paw'].rotation_euler.x = -swing
        for b in rig.pose.bones:
            if b.name.startswith('anchor_'):
                continue
            b.keyframe_insert(data_path='location',frame=frame)
            b.keyframe_insert(data_path='rotation_euler',frame=frame)
    track = rig.animation_data.nla_tracks.new()
    track.name = mode
    track.strips.new(mode,0,action)
    track.mute = True
    rig.animation_data.action = None
scene.frame_set(0)
bpy.ops.export_scene.gltf(filepath=str(output),export_format='GLB',
    export_animation_mode='ACTIONS',export_force_sampling=True,export_morph_normal=False,export_image_format='AUTO')

if '--rigs-only' in sys.argv:
    # runpy calls this file once per body. Skip only the thumbnail pass.
    pieces.clear()

# Render the menu pictures from the same meshes and atlas as the bundled GLB.
thumbs = output.parents[1] / 'wardrobe'
thumbs.mkdir(exist_ok=True)
scene.render.engine = 'CYCLES'
scene.cycles.samples = 8
scene.cycles.use_denoising = True
scene.render.resolution_x = scene.render.resolution_y = 224
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = 'PNG'
scene.render.image_settings.color_mode = 'RGBA'
scene.view_settings.view_transform = 'Standard'
scene.world = bpy.data.worlds.new('Studio')
scene.world.color = (.72,.72,.72)
rig.data.pose_position = 'REST'
bpy.data.objects['Coat'].hide_render = True
bpy.ops.object.light_add(type='SUN',location=(4,-5,7))
sun = bpy.context.object
sun.rotation_euler = (-sun.location).to_track_quat('-Z','Y').to_euler()
sun.data.energy = 2.35
sun.data.angle = .5
bpy.ops.object.camera_add()
camera = scene.camera = bpy.context.object
camera.data.type = 'ORTHO'
for item in pieces if file == 'mochi' else []:
    for other in pieces:
        other.hide_render = other != item
    points = [p.co for p in item.data.vertices]
    direction = (.43,.32,1)
    if item.name in ('Round','Shades','Hearts'):
        direction = (.18,.20,1)
    if item.name in ('Hoodie','Bee','Sailor'):
        direction = (1,.52,.48)
    orientation = Vector(xyz(*direction)).to_track_quat('Z','Y')
    camera.rotation_euler = orientation.to_euler()
    projected = [orientation.inverted() @ p for p in points]
    low,high = [Vector([fn(p[i] for p in projected) for i in range(3)]) for fn in (min,max)]
    camera.location = orientation @ ((low+high)/2 + Vector((0,0,5)))
    camera.data.ortho_scale = max((high-low)[:2])*1.09
    scene.render.filepath = str(thumbs / (item.name.lower()+'.png'))
    bpy.ops.render.render(write_still=True)
