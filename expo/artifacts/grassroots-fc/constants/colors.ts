// The only colour/theme definition. System fonts are used throughout.
export type TextScale='xs'|'sm'|'md'|'lg'|'xl'|'display'|'score'|'hero';
export type SpaceScale=1|2|3|4|5;
export type LineHeightScale='tight'|'small'|'compact'|'body'|'large'|'display';
export type TrackingScale='compact'|'normal'|'wide'|'display';
const text:Record<TextScale,number>={xs:10,sm:12,md:14,lg:18,xl:24,display:28,score:36,hero:40};
const space:Record<SpaceScale,number>={1:4,2:8,3:12,4:16,5:20};
const lineHeight:Record<LineHeightScale,number>={tight:11,small:14,compact:17,body:20,large:24,display:28};
const tracking:Record<TrackingScale,number>={compact:.3,normal:.5,wide:.8,display:1.1};
const colors={
  light:{
    text:'#202923',tint:'#24583c',background:'#f7f8f5',foreground:'#202923',
    card:'#ffffff',cardForeground:'#202923',primary:'#24583c',primaryForeground:'#ffffff',
    secondary:'#ebeee8',secondaryForeground:'#263c2e',muted:'#eff1ed',mutedForeground:'#637066',
    accent:'#e6eee5',accentForeground:'#24583c',destructive:'#a02f2f',destructiveForeground:'#ffffff',
    border:'#d7ddd4',input:'#d7ddd4',placeholder:'#c6cac5',warning:'#a02f2f',warningForeground:'#ffffff',
    yellow:'#c59600',
    pitch:'#4c8753',pitchBorder:'#367341',pitchLine:'rgba(255,255,255,.55)',pitchGoal:'rgba(255,255,255,.75)',
    pitchMarker:'#f7f8f5',pitchEmpty:'rgba(247,248,245,.22)',pitchSelected:'#fff2bc',
  },
  fit:{Poor:'#a02f2f',OK:'#8a6d1d',Good:'#427547',Great:'#24583c'},
  radius:4,
  text,space,lineHeight,tracking,
};
export default colors;
