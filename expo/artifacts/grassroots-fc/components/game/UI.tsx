import React from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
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
export type CompactAction={id:string;title:string;onPress:()=>void;disabled?:boolean;secondary?:boolean};
export type CompactDetail={label:string;value:string|number};
export function CompactPlayerRow({id,name,position,age,overall,status,onPress}:{
  id:string;name:string;position:string;age:number;overall:number;status?:string;onPress:()=>void;
}) {
  const hint=`${position} · age ${age}${status?` · ${status}`:''}`;
  return <Pressable
    testID={id}
    accessibilityRole="button"
    accessibilityLabel={`${name}, ${hint} · ${overall} OVR`}
    accessibilityHint="Opens player actions"
    onPress={onPress}
    style={({pressed})=>[compactStyles.playerRow,{opacity:pressed?.72:1}]}
  >
    <View style={compactStyles.playerCopy}>
      <Text numberOfLines={1} style={compactStyles.playerName}>{name}</Text>
      <Text numberOfLines={1} style={compactStyles.playerMeta}>{hint}</Text>
    </View>
    <Text style={compactStyles.playerOverall}>{overall} OVR</Text>
    <Text accessibilityElementsHidden style={compactStyles.chevron}>›</Text>
  </Pressable>;
}
export function CompactActionSheet({visible,title,description,details=[],actions,onClose}:{
  visible:boolean;title:string;description?:string;details?:CompactDetail[];actions:CompactAction[];onClose:()=>void;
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
          <Text numberOfLines={2} style={compactStyles.sheetTitle}>{title}</Text>
          <Button title="Close" secondary id="compact-action-close" onPress={onClose}/>
        </View>
        <ScrollView style={compactStyles.sheetScroll} contentContainerStyle={compactStyles.sheetContent}
          keyboardShouldPersistTaps="handled">
          {!!description&&<Text style={s.note}>{description}</Text>}
          {!!details.length&&<View style={compactStyles.detailList}>
            {details.map(detail=><View key={detail.label} style={compactStyles.detailRow}>
              <Text style={compactStyles.detailLabel}>{detail.label}</Text>
              <Text style={compactStyles.detailValue}>{detail.value}</Text>
            </View>)}
          </View>}
          {!actions.length&&<Note>No actions available.</Note>}
          {actions.map(action=><Button
            key={action.id}
            title={action.title}
            secondary={action.secondary}
            disabled={action.disabled}
            id={action.id}
            onPress={()=>{onClose();action.onPress();}}
          />)}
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
  playerRow:{
    minHeight:56,flexDirection:'row',alignItems:'center',gap:colors.space[2],
    borderBottomWidth:1,borderColor:c.border,paddingHorizontal:colors.space[1],paddingVertical:colors.space[1],
  },
  playerCopy:{flex:1,minWidth:0,gap:2},
  playerName:{fontSize:colors.text.md,fontWeight:'700',color:c.foreground},
  playerMeta:{fontSize:colors.text.xs,color:c.mutedForeground},
  playerOverall:{fontSize:colors.text.md,fontWeight:'700',color:c.foreground,fontVariant:['tabular-nums']},
  chevron:{fontSize:colors.text.xl,lineHeight:colors.lineHeight.tight,color:c.mutedForeground},
  overlay:{position:'absolute',top:0,right:0,bottom:0,left:0,flex:1,justifyContent:'flex-end',backgroundColor:c.shadow},
  sheet:{
    width:'100%',maxWidth:560,maxHeight:'82%',alignSelf:'center',
    backgroundColor:c.card,borderTopLeftRadius:colors.radiusLarge,borderTopRightRadius:colors.radiusLarge,
    paddingHorizontal:colors.space[3],paddingTop:colors.space[1],paddingBottom:colors.space[2],gap:colors.space[1],
  },
  grabber:{width:36,height:4,alignSelf:'center',borderRadius:colors.radiusPill,backgroundColor:c.border},
  sheetHeader:{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:colors.space[2]},
  sheetTitle:{flex:1,fontSize:colors.text.lg,fontWeight:'700',color:c.foreground},
  sheetScroll:{flexShrink:1,minHeight:0},
  sheetContent:{gap:colors.space[1],paddingBottom:colors.space[1]},
  detailList:{borderTopWidth:1,borderBottomWidth:1,borderColor:c.border,paddingVertical:colors.space[1],gap:2},
  detailRow:{minHeight:24,flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:colors.space[2]},
  detailLabel:{flex:1,fontSize:colors.text.sm,color:c.mutedForeground},
  detailValue:{fontSize:colors.text.sm,fontWeight:'600',color:c.foreground,textAlign:'right'},
});
