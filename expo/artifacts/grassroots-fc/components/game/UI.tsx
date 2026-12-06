import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import colors from '@/constants/colors';
import type { FitLabel } from '@/game/tactics';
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
export function Line({label,value}:{label:string;value:string|number}) {
  return <View style={s.line}><Text style={[s.text,{flex:1}]}>{label}</Text><Text style={s.value}>{value}</Text></View>;
}
export function Note({children}:{children:React.ReactNode}) {return <Text style={s.note}>{children}</Text>;}
export function FitNote({label}:{label:FitLabel}) {
  return <Text style={[s.note,{fontWeight:'600',color:colors.fit[label]}]}>Squad fit: {label}</Text>;
}
export const s=StyleSheet.create({
  panel:{backgroundColor:c.card,borderWidth:1,borderColor:c.border,borderRadius:colors.radius,padding:16,gap:10},
  heading:{fontSize:19,fontWeight:'600',color:c.foreground},
  text:{fontSize:14,lineHeight:21,color:c.foreground},
  note:{fontSize:13,lineHeight:20,color:c.mutedForeground},
  value:{fontSize:14,fontWeight:'600',color:c.foreground,textAlign:'right',flexShrink:1},
  line:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:12,paddingVertical:5},
  row:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:8},
  separator:{borderBottomWidth:1,borderColor:c.border,paddingVertical:10,gap:6},
  button:{minHeight:44,backgroundColor:c.primary,borderRadius:colors.radius,paddingHorizontal:14,paddingVertical:12,justifyContent:'center',alignItems:'center'},
  secondary:{backgroundColor:c.secondary},
  buttonText:{fontSize:14,fontWeight:'600',color:c.primaryForeground},
});
