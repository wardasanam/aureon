export const ASSETS='./assets/AUREON/';
export const MODELS={
 sofa:'Living/sofa_03', loveseat:'Living/sofa_02', chair:'Living/modern_arm_chair_01', lounge:'Living/mid_century_lounge_chair',
 plant:'Decor/potted_plant_01', smallPlant:'Decor/potted_plant_02', vase:'Decor/ceramic_vase_02', pendant:'Decor/modern_ceiling_lamp_01', lamp:'Decor/desk_lamp_arm_01',
 table:'Dining/dining_table', diningChair:'Dining/dining_chair_02', bed:'Bedroom/king-bed', nightstand:'Bedroom/bedside-table', wardrobe:'Bedroom/wardrobe',
 bath:'Bathroom/freestanding-bathtub', shower:'Bathroom/shower-stall', toilet:'Bathroom/toilet', basin:'Bathroom/washbasin',
 fridge:'Kitchen/large-fridge', cabinet:'Kitchen/lower-cabinet', drawers:'Kitchen/drawers-cabinet', sink:'Kitchen/sink-cabinet', upper:'Kitchen/upper-cabinet', oven:'Kitchen/tall-cabinet-with-oven', coffee:'Kitchen/coffee-brewer', cooktop:'Kitchen/cooktop', stool:'Kitchen/stool'
};
export const modelURL=k=>ASSETS+MODELS[k]+'.glb';
