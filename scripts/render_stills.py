import bpy, math, os
from mathutils import Vector
from pathlib import Path
root=Path(__file__).resolve().parents[1]
A=root/'public/assets/AUREON'
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
def v(x,y,z):return (x,-z,y)
def mat(name,color,rough=.7,metal=0,tex=None):
 m=bpy.data.materials.new(name);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if tex:
  n=m.node_tree.nodes.new('ShaderNodeTexImage');n.image=bpy.data.images.load(str(A/'PBR'/tex/'Diffuse.jpg'),check_existing=True);n.extension='REPEAT';m.node_tree.links.new(n.outputs['Color'],p.inputs['Base Color'])
 return m
stone=mat('Marble',(.72,.67,.59),.34,tex='marble_01')
wood=mat('Walnut',(.25,.16,.09),.55,tex='walnut_veneer')
linen=mat('Linen',(.7,.62,.49),.9,tex='rough_linen')
plaster=mat('Plaster',(.71,.64,.53),.85)
ceiling=mat('Ceiling',(.82,.77,.68),.85)
dark=mat('Dark trim',(.06,.046,.035),.5)
bronze=mat('Bronze',(.33,.22,.11),.33,.75)
tvmat=mat('Television',(.011,.013,.014),.2,.3)
def box(name,w,h,d,m,x,y,z):
 bpy.ops.mesh.primitive_cube_add(size=1,location=v(x,y,z));o=bpy.context.object;o.name=name;o.dimensions=(w,d,h);bpy.ops.object.transform_apply(location=False,rotation=False,scale=True);o.data.materials.append(m)
 return o
def cylinder(name,r,h,m,x,y,z,scale=(1,1,1)):
 bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=r,depth=h,location=v(x,y,z));o=bpy.context.object;o.name=name;o.scale=scale;o.data.materials.append(m);return o
def model(path,x,z,rotation=0,y=0,scale=1):
 bpy.ops.import_scene.gltf(filepath=str(A/(path+'.glb')))
 oo=list(bpy.context.selected_objects); top=[o for o in oo if not o.parent]
 parent=bpy.data.objects.new(path,None);bpy.context.collection.objects.link(parent)
 for o in top:o.parent=parent
 parent.rotation_euler.z=rotation;parent.scale=(scale,scale,scale);bpy.context.view_layer.update()
 coords=[o.matrix_world@Vector(c) for o in oo if o.type=='MESH' for c in o.bound_box]
 mi=[min(c[i] for c in coords) for i in range(3)];ma=[max(c[i] for c in coords) for i in range(3)]
 parent.location=(x-(mi[0]+ma[0])/2,-z-(mi[1]+ma[1])/2,y-mi[2]);bpy.context.view_layer.update()
 return parent
box('Stone floor',16,.16,12,stone,0,-.08,0)
box('Living floor',7.4,.02,6.9,wood,-4.25,.011,-2.5)
box('Bedroom floor',7.8,.02,4.8,wood,-4,.011,3.5)
box('Ceiling',16.45,.22,12.4,ceiling,0,3.49,0)
box('West wall',.22,3.35,12.4,plaster,-8.12,1.675,0)
box('East wall',.22,3.35,12.4,plaster,8.12,1.675,0)
box('South wall',16.35,3.35,.2,plaster,0,1.675,6.08)
for i in range(11):box('Window mullion',.065,3.35,.14,bronze,-8+1.6*i,1.675,-6)
for y in [.03,3.31]:box('Window trim',16,.065,.18,bronze,0,y,-6)
box('Wall',5.1,3.35,.18,plaster,-5.45,1.675,1.25)
box('Wall',1.1,3.35,.18,plaster,-.55,1.675,1.25)
box('Wall',.18,3.35,4.7,plaster,.05,1.675,3.65)
box('Wall',.18,3.35,4.7,plaster,3.95,1.675,3.65)
box('Wall',2.1,3.35,.18,plaster,1.1,1.675,1.25)
box('Walnut feature',.08,3.26,4.9,wood,-7.95,1.64,-2.6)
for i in range(20):box('Slat',.06,3.22,.025,dark,-7.89,1.64,-5+i*.26)
box('Marble panel',.11,2.77,3.1,stone,-7.8,1.45,-2.4)
box('Rug',5.25,.025,3.5,linen,-4.45,.027,-2.75)
model('Living/sofa_03',-3.1,-2.25,-math.pi/2)
model('Living/sofa_02',-4.65,-4.45)
model('Living/modern_arm_chair_01',-5.5,-.4,math.pi*.48)
model('Living/mid_century_lounge_chair',-6.57,-4.55,math.pi*.36,scale=.83)
model('Decor/potted_plant_01',-7.15,-5.25)
model('Decor/potted_plant_02',-.65,-5.3)
cylinder('Coffee table',.62,.085,stone,-4.8,.46,-2.65,(1.2,.85,1));cylinder('Table base',.26,.41,dark,-4.8,.21,-2.65)
model('Decor/ceramic_vase_02',-4.69,-2.69,y=.52,scale=.7)
box('Television',.085,1.27,2.25,tvmat,-7.67,1.64,-2.4)
box('Console',.46,.29,3.6,wood,-7.62,.36,-2.4)
model('Dining/dining_table',2.45,-3.7,math.pi/2)
for x in [1.32,3.58]:
 for z in [-4.33,-3.12]:model('Dining/dining_chair_02',x,z,-math.pi/2 if x<2 else math.pi/2)
model('Dining/dining_chair_02',2.45,-5)
model('Decor/ceramic_vase_02',2.45,-3.7,y=.89,scale=.82)
model('Decor/modern_ceiling_lamp_01',2.45,-3.7,y=2.28)
box('Kitchen feature',.14,2.75,5.9,wood,7.91,1.4,-2.3)
for i in range(5):model('Kitchen/'+('sink-cabinet' if i==1 else 'drawers-cabinet' if i==3 else 'lower-cabinet'),7.46,-4.9+i*.61,-math.pi/2)
box('Worktop',.7,.058,3.22,stone,7.4,.91,-3.68)
for i in range(4):model('Kitchen/upper-cabinet',7.67,-4.9+i*.62,-math.pi/2,y=1.64)
model('Kitchen/large-fridge',7.42,-.47,-math.pi/2)
model('Kitchen/tall-cabinet-with-oven',7.47,-1.31,-math.pi/2)
box('Island',1.22,.87,2.75,wood,5.1,.435,-2.65);box('Island worktop',1.48,.085,2.95,stone,5.1,.91,-2.65)
for z in [-3.45,-2.1]:model('Kitchen/stool',3.95,z,math.pi/2)
for z in [-3.35,-1.94]:model('Decor/modern_ceiling_lamp_01',5.1,z,y=2.22)
box('Headboard',4.4,2.6,.12,linen,-4.8,1.3,5.92);box('Rug',4.8,.025,3.8,linen,-4.7,.027,3.7)
model('Bedroom/king-bed',-4.8,4.57,math.pi)
for x in [-6.25,-3.35]:
 model('Bedroom/bedside-table',x,5.03);model('Decor/desk_lamp_arm_01',x,5.03,y=.46,scale=.54)
model('Bedroom/wardrobe',-7.42,3.7,math.pi/2)
model('Living/modern_arm_chair_01',-2.25,2.37,math.pi*.8,scale=.85)
box('Bath stone wall',3.8,2.85,.06,stone,2,1.425,5.96);box('Bath stone wall',.06,2.85,4.6,stone,.18,1.425,3.65)
model('Bathroom/freestanding-bathtub',1.22,2.3,math.pi/2);model('Bathroom/shower-stall',3.25,5.15,math.pi);model('Bathroom/toilet',.8,5.15,math.pi/2);model('Bathroom/washbasin',3.56,3.22,-math.pi/2)
box('Arrival console',2.35,.13,.42,stone,6.1,.85,5.6)
model('Decor/ceramic_vase_02',5.5,5.6,y=.92);model('Decor/potted_plant_01',7.25,5.1)
# World HDR and a high-resolution skyline visible to the camera.
world=bpy.context.scene.world;world.use_nodes=True;nt=world.node_tree;nt.nodes.clear()
out=nt.nodes.new('ShaderNodeOutputWorld');bg=nt.nodes.new('ShaderNodeBackground');env=nt.nodes.new('ShaderNodeTexEnvironment');env.image=bpy.data.images.load(str(A/'Environment/shanghai_bund.hdr'));bg.inputs['Strength'].default_value=.65;nt.links.new(env.outputs['Color'],bg.inputs['Color']);nt.links.new(bg.outputs['Background'],out.inputs['Surface'])
# Distant background as luminous geometry: this prevents the original street-level
# panorama from appearing outside the high-rise glazing.
sky=bpy.data.materials.new('AUREON skyline');sky.use_nodes=True
nt=sky.node_tree;nt.nodes.clear();o=nt.nodes.new('ShaderNodeOutputMaterial');e=nt.nodes.new('ShaderNodeEmission');i=nt.nodes.new('ShaderNodeTexImage');i.image=bpy.data.images.load(str(A/'Environment/aureon-skyline.png'));e.inputs['Strength'].default_value=.9;nt.links.new(i.outputs['Color'],e.inputs['Color']);nt.links.new(e.outputs['Emission'],o.inputs['Surface'])
bpy.ops.mesh.primitive_plane_add(size=2,location=v(0,-5,-65),rotation=(math.pi/2,0,0));skyplane=bpy.context.object;skyplane.name='Distant city backdrop';skyplane.scale=(95,47.5,1);skyplane.data.materials.append(sky);skyplane.visible_shadow=False;skyplane.visible_diffuse=False;skyplane.visible_glossy=False
def area(x,z,energy,size=2):
 data=bpy.data.lights.new('Soft ceiling','AREA');data.energy=energy;data.color=(1,.79,.57);data.shape='DISK';data.size=size;o=bpy.data.objects.new('Soft ceiling',data);bpy.context.collection.objects.link(o);o.location=v(x,3.25,z)
for x,z,energy in [(-6,-1.8,130),(-2.8,-1.8,170),(-4.8,-4.8,130),(.5,-3.2,110),(4.3,-3.5,125),(6.4,-2.8,140),(-5,3.5,150),(-2,4.9,100),(1.8,3.5,130),(5.8,4.5,130)]:area(x,z,energy)
sun=bpy.data.lights.new('Sunlight','SUN');sun.energy=2.0;sun.angle=.12;sun.color=(1,.84,.64);s=bpy.data.objects.new('Sunlight',sun);bpy.context.collection.objects.link(s);s.rotation_euler=(Vector(v(1,0,2))-Vector(v(-5.4,5.5,-13))).to_track_quat('-Z','Y').to_euler()
scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.device='CPU';scene.cycles.samples=32;scene.cycles.use_denoising=False;scene.render.resolution_x=820;scene.render.resolution_y=550;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=88;scene.view_settings.view_transform='AgX';scene.view_settings.look='AgX - Medium High Contrast';scene.view_settings.exposure=.5
camera=bpy.data.cameras.new('Walkthrough');c=bpy.data.objects.new('Walkthrough',camera);bpy.context.collection.objects.link(c);scene.camera=c;camera.lens=25
views={'living':((-4.1,1.63,.65),(-4.7,1.28,-4.7)),'dining':((-.8,1.63,-1.7),(3.8,1.25,-3.8)),'kitchen':((2.7,1.63,-.5),(6.5,1.35,-1.4)),'bedroom':((-1.3,1.63,4.6),(-5.8,1.35,3.8)),'bath':((2,1.63,5.25),(.6,1.3,2.4)),'entry':((5.6,1.63,4.6),(5.2,1.35,-3.3))}
for k,(pos,target) in views.items():
 if os.environ.get('AUREON_STILLS') and k not in os.environ['AUREON_STILLS'].split(','): continue
 c.location=v(*pos);c.rotation_euler=(Vector(v(*target))-c.location).to_track_quat('-Z','Y').to_euler();scene.render.filepath=str(root/'public/stills'/f'{k}.jpg');print('RENDERING',k,flush=True);bpy.ops.render.render(write_still=True)
