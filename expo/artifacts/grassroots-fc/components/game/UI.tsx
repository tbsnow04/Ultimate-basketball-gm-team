import React from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import { ratingBubbleColor } from './lineupUi';
const c=colors.light;
export const money=(n:number) => `${n<0?'-':''}£${Math.abs(Math.round(n)).toLocaleString('en-GB')}`;
export function Button({title,onPress,disabled=false,secondary=false,id}:{title:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;id?:string}) {
  return <Pressable testID={id} accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress}
    style={({pressed})=>[s.button,secondary&&s.secondary,{opacity:disabled?.4:pressed?.7:1}]}>
    <Text style={[s.buttonText,secondary&&{color:c.primary}]}>{title}</Text>
  </Pressable>;
}
export function Panel({title,children}:{title:string;children:React.ReactNode}) {
  return <View style={s.panel}><Text style={s.heading}>{title}</Text>{children}</View>;
}
export function Line({label,value,onPress}:{label:React.ReactNode;value:React.ReactNode;onPress?:()=>void}) {
  const contents=<><Text style={[s.text,{flex:1}]}>{label}</Text><Text style={s.value}>{value}</Text></>;
  return onPress
    ?<Pressable accessibilityRole="button" accessibilityHint="Opens player profile" onPress={onPress} style={s.line}>{contents}</Pressable>
    :<View style={s.line}>{contents}</View>;
}
export function Note({children}:{children:React.ReactNode}) {return <Text style={s.note}>{children}</Text>;}
export function SegmentedControl({id,options,value,onChange}:{
  id:string;options:readonly {value:string;label:string}[];value:string;onChange:(value:string)=>void;
}) {
  return <View style={compactStyles.segmentTrack} accessibilityRole="tablist">
    {options.map(option=><Pressable key={option.value} testID={`${id}-${option.value.toLowerCase().replaceAll(' ','-')}`}
      accessibilityRole="tab" accessibilityState={{selected:value===option.value}} onPress={()=>onChange(option.value)}
      style={({pressed})=>[compactStyles.segment,value===option.value&&compactStyles.segmentSelected,
        pressed&&compactStyles.segmentPressed]}>
      <Text numberOfLines={1} style={[compactStyles.segmentText,value===option.value&&compactStyles.segmentTextSelected]}>
        {option.label}
      </Text>
    </Pressable>)}
  </View>;
}
export function PillChip({id,title,selected,onPress,hint}:{
  id:string;title:string;selected:boolean;onPress:()=>void;hint?:string;
}) {
  return <Pressable testID={id} accessibilityRole="button" accessibilityState={{selected}}
    accessibilityHint={hint} onPress={onPress}
    style={({pressed})=>[compactStyles.pillChip,selected&&compactStyles.pillChipSelected,
      pressed&&compactStyles.segmentPressed]}>
    <Text style={[compactStyles.pillText,selected&&compactStyles.pillTextSelected]}>{title}</Text>
  </Pressable>;
}
export type CompactAction={
  id:string;title:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;hint?:string;danger?:boolean;
};
export type CompactDetail={label:string;value:string|number};
export function CompactPlayerRow({id,name,position,age,overall,status,onPress,presentation='default',weeklyWage,value,statusTone='muted'}:{
  id:string;name:string;position:string;age:number;overall:number;status?:string;onPress:()=>void;
  presentation?:'default'|'hub';weeklyWage?:number;value?:number;statusTone?:'muted'|'amber'|'blue'|'red';
}) {
  const hint=`${position} · age ${age}${status?` · ${status}`:''}`;
  return <Pressable
    testID={id}
    accessibilityRole="button"
    accessibilityLabel={presentation==='hub'
      ?`${name}, ${position}, age ${age}, ${money(weeklyWage??0)} per week, ${money(value??0)}, ${status??''}`
      :`${name}, ${hint} · ${overall} OVR`}
    accessibilityHint="Opens player actions"
    onPress={onPress}
    style={({pressed})=>[compactStyles.playerRow,presentation==='hub'&&compactStyles.hubPlayerRow,{opacity:pressed?.72:1}]}
  >
    {presentation==='hub'&&<RatingTile overall={overall} size="small"/>}
    <View style={compactStyles.playerCopy}>
      <Text numberOfLines={1} style={compactStyles.playerName}>{name}</Text>
      <Text numberOfLines={1} style={compactStyles.playerMeta}>{presentation==='hub'
        ?`${position} · ${age} · ${money(weeklyWage??0)}/wk`:hint}</Text>
    </View>
    {presentation==='hub'
      ?<View style={compactStyles.hubRight}>
        <Text style={compactStyles.hubValue}>{money(value??0)}</Text>
        <Text numberOfLines={1} style={[compactStyles.hubStatus,{
          color:statusTone==='red'?c.destructive:statusTone==='amber'?c.yellow:
            statusTone==='blue'?c.primary:c.mutedForeground,
        }]}>{status}</Text>
      </View>
      :<>
        <Text style={compactStyles.playerOverall}>{overall} OVR</Text>
        <Text accessibilityElementsHidden style={compactStyles.chevron}>›</Text>
      </>}
  </Pressable>;
}
export function MarketPlayerRow({id,name,position,age,club,overall,price,contract,onPress,statusTone='muted'}:{
  id:string;name:string;position:string;age:number;club:string;overall:number;price:number;contract:string;
  onPress:()=>void;statusTone?:'muted'|'amber';
}) {
  return <Pressable testID={id} accessibilityRole="button"
    accessibilityLabel={`${name}, ${position}, age ${age}, ${club}, ${price?money(price):'free'}, ${contract}`}
    accessibilityHint="Opens the player market profile" onPress={onPress}
    style={({pressed})=>[compactStyles.marketRow,{opacity:pressed?.72:1}]}>
    <RatingTile overall={overall} size="small"/>
    <View style={compactStyles.playerCopy}>
      <Text numberOfLines={1} style={compactStyles.playerName}>{name}</Text>
      <Text numberOfLines={1} style={compactStyles.playerMeta}>{position} · {age} · {club}</Text>
    </View>
    <View style={compactStyles.hubRight}>
      <Text style={compactStyles.hubValue}>{price?money(price):'Free'}</Text>
      <Text numberOfLines={1} style={[compactStyles.hubStatus,{color:statusTone==='amber'?c.yellow:c.mutedForeground}]}>
        {contract}
      </Text>
    </View>
  </Pressable>;
}
function RatingTile({overall,size='regular'}:{overall:number;size?:'small'|'regular'}) {
  return <View style={[compactStyles.ratingTile,size==='small'&&compactStyles.ratingTileSmall,
    {backgroundColor:ratingBubbleColor(overall)}]}>
    <Text style={compactStyles.ratingText}>{overall}</Text>
  </View>;
}
export function CompactActionSheet({visible,title,description,details=[],actions,onClose,actionStyle='buttons',ratingOverall}:{
  visible:boolean;title:string;description?:string;details?:CompactDetail[];actions:CompactAction[];onClose:()=>void;
  actionStyle?:'buttons'|'list';ratingOverall?:number;
}) {
  return <Modal transparent visible={visible} animationType={Platform.OS==='web'?'none':'slide'} onRequestClose={onClose}>
    <View style={compactStyles.overlay}>
      <Pressable
        testID="compact-action-backdrop"
        accessibilityRole="button"
        accessibilityLabel="Close player actions"
        style={StyleSheet.absoluteFill}
        onPress={onClose}
      />
      <View testID="compact-action-sheet" accessibilityViewIsModal style={compactStyles.sheet}>
        <View style={compactStyles.grabber}/>
        <View style={compactStyles.sheetHeader}>
          {actionStyle==='list'&&ratingOverall!==undefined&&<RatingTile overall={ratingOverall}/>}
          <View style={compactStyles.sheetTitleCopy}>
            <Text numberOfLines={2} style={compactStyles.sheetTitle}>{title}</Text>
            {actionStyle==='list'&&!!description&&<Text numberOfLines={1} style={s.note}>{description}</Text>}
          </View>
          {actionStyle==='list'
            ?<Pressable testID="compact-action-close" accessibilityRole="button" accessibilityLabel="Close player actions"
              onPress={onClose} style={compactStyles.closeIcon}><Text style={compactStyles.closeIconText}>×</Text></Pressable>
            :<Button title="Close" secondary id="compact-action-close" onPress={onClose}/>}
        </View>
        <ScrollView style={compactStyles.sheetScroll} contentContainerStyle={compactStyles.sheetContent}
          keyboardShouldPersistTaps="handled">
          {actionStyle!=='list'&&!!description&&<Text style={s.note}>{description}</Text>}
          {!!details.length&&<View style={compactStyles.detailList}>
            {details.map(detail=><View key={detail.label} style={compactStyles.detailRow}>
              <Text style={compactStyles.detailLabel}>{detail.label}</Text>
              <Text style={compactStyles.detailValue}>{detail.value}</Text>
            </View>)}
          </View>}
          {!actions.length&&<Note>No actions available.</Note>}
          {actions.map(action=>actionStyle==='list'
            ?<Pressable key={action.id} testID={action.id} accessibilityRole="button"
              accessibilityState={{disabled:Boolean(action.disabled)}} disabled={action.disabled}
              onPress={()=>{onClose();action.onPress();}}
              style={({pressed})=>[compactStyles.actionListRow,action.danger&&compactStyles.actionDanger,
                {opacity:action.disabled?.4:pressed?.68:1}]}>
              <Text style={[compactStyles.actionListText,action.danger&&compactStyles.actionDangerText]}>
                {action.title}
              </Text>
              {!!action.hint&&<Text numberOfLines={1} style={compactStyles.actionHint}>{action.hint}</Text>}
            </Pressable>
            :<Button key={action.id} title={action.title} secondary={action.secondary} disabled={action.disabled}
              id={action.id} onPress={()=>{onClose();action.onPress();}}/>)}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}
export const s=StyleSheet.create({
  panel:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,borderRadius:colors.radius,padding:colors.space[2],gap:colors.space[1]},
  heading:{fontSize:colors.text.lg,fontWeight:'600',color:c.foreground},
  text:{fontSize:colors.text.md,lineHeight:colors.lineHeight.body,color:c.foreground},
  note:{fontSize:colors.text.sm,lineHeight:colors.lineHeight.compact,color:c.mutedForeground},
  value:{fontSize:colors.text.md,fontWeight:'600',color:c.foreground,textAlign:'right',flexShrink:1},
  line:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2],paddingVertical:colors.space[1]},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:colors.space[1]},
  separator:{borderBottomWidth:1,borderColor:c.border,paddingVertical:colors.space[1],gap:colors.space[1]},
  button:{minHeight:44,backgroundColor:c.primary,borderRadius:colors.radius,paddingHorizontal:colors.space[2],paddingVertical:colors.space[2],justifyContent:'center',alignItems:'center'},
  secondary:{backgroundColor:c.secondary},
  buttonText:{fontSize:colors.text.md,fontWeight:'600',color:c.primaryForeground},
});
const compactStyles=StyleSheet.create({
  segmentTrack:{minHeight:42,flexDirection:'row',alignItems:'center',padding:3,gap:2,
    backgroundColor:c.secondary,borderRadius:12},
  segment:{height:36,flex:1,minWidth:0,justifyContent:'center',alignItems:'center',paddingHorizontal:4,borderRadius:10},
  segmentSelected:{backgroundColor:c.card,borderWidth:1,borderColor:c.border},
  segmentText:{fontSize:colors.text.sm,color:c.mutedForeground,fontWeight:'500'},
  segmentTextSelected:{color:c.primary,fontWeight:'700'},
  segmentPressed:{opacity:.68},
  pillChip:{minHeight:32,paddingHorizontal:12,justifyContent:'center',alignItems:'center',
    borderWidth:1,borderColor:c.border,borderRadius:colors.radiusPill,backgroundColor:c.card},
  pillChipSelected:{backgroundColor:c.primary,borderColor:c.primary},
  pillText:{fontSize:colors.text.sm,color:c.foreground,fontWeight:'600'},
  pillTextSelected:{color:c.primaryForeground},
  playerRow:{
    minHeight:56,flexDirection:'row',alignItems:'center',gap:colors.space[2],
    borderBottomWidth:1,borderColor:c.border,paddingHorizontal:colors.space[1],paddingVertical:colors.space[1],
  },
  hubPlayerRow:{minHeight:66,paddingHorizontal:0,gap:colors.space[1]},
  marketRow:{minHeight:62,flexDirection:'row',alignItems:'center',gap:colors.space[1],
    borderBottomWidth:1,borderColor:c.border,paddingHorizontal:colors.space[1],paddingVertical:colors.space[1]},
  playerCopy:{flex:1,minWidth:0,gap:2},
  playerName:{fontSize:colors.text.md,fontWeight:'700',color:c.foreground},
  playerMeta:{fontSize:colors.text.xs,color:c.mutedForeground},
  playerOverall:{fontSize:colors.text.md,fontWeight:'700',color:c.foreground,fontVariant:['tabular-nums']},
  chevron:{fontSize:colors.text.xl,lineHeight:colors.lineHeight.tight,color:c.mutedForeground},
  ratingTile:{width:56,height:56,justifyContent:'center',alignItems:'center',borderRadius:colors.radius,
    backgroundColor:c.primary},
  ratingTileSmall:{width:44,height:44},
  ratingText:{fontSize:colors.text.lg,fontWeight:'800',color:c.primaryForeground,fontVariant:['tabular-nums']},
  hubRight:{width:94,alignItems:'flex-end',gap:3},
  hubValue:{fontSize:colors.text.md,fontWeight:'800',color:c.foreground,fontVariant:['tabular-nums']},
  hubStatus:{maxWidth:'100%',fontSize:colors.text.xs,fontWeight:'700'},
  overlay:{position:'absolute',top:0,right:0,bottom:0,left:0,flex:1,justifyContent:'flex-end',backgroundColor:c.shadow},
  sheet:{
    width:'100%',maxWidth:560,maxHeight:'82%',alignSelf:'center',
    backgroundColor:c.card,borderTopLeftRadius:colors.radiusLarge,borderTopRightRadius:colors.radiusLarge,
    paddingHorizontal:colors.space[3],paddingTop:colors.space[1],paddingBottom:colors.space[2],gap:colors.space[1],
  },
  grabber:{width:36,height:4,alignSelf:'center',borderRadius:colors.radiusPill,backgroundColor:c.border},
  sheetHeader:{minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
  sheetTitleCopy:{flex:1,minWidth:0,gap:2},
  sheetTitle:{fontSize:colors.text.lg,fontWeight:'700',color:c.foreground},
  closeIcon:{width:34,height:34,borderRadius:colors.radiusPill,justifyContent:'center',alignItems:'center',
    backgroundColor:c.secondary},
  closeIconText:{fontSize:colors.text.xl,lineHeight:colors.lineHeight.tight,color:c.foreground},
  sheetScroll:{flexShrink:1,minHeight:0},
  sheetContent:{gap:colors.space[1],paddingBottom:colors.space[1]},
  detailList:{borderTopWidth:1,borderBottomWidth:1,borderColor:c.border,paddingVertical:colors.space[1],gap:2},
  detailRow:{minHeight:24,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:colors.space[2]},
  detailLabel:{flex:1,fontSize:colors.text.sm,color:c.mutedForeground},
  detailValue:{fontSize:colors.text.sm,fontWeight:'600',color:c.foreground,textAlign:'right'},
  actionListRow:{minHeight:52,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2],
    paddingHorizontal:colors.space[1],borderBottomWidth:1,borderColor:c.border},
  actionListText:{flexShrink:1,fontSize:colors.text.md,fontWeight:'600',color:c.foreground},
  actionHint:{flexShrink:0,fontSize:colors.text.sm,color:c.mutedForeground,textAlign:'right'},
  actionDanger:{borderBottomWidth:0},
  actionDangerText:{color:c.destructive},
});
