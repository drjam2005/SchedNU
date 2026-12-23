// Shared by calendar blocks, drawer labels and the standalone PNG renderer.
export const lightColors=[
  ['#1458d7','#ffffff'],['#ffb844','#351400'],['#007963','#ffffff'],
  ['#7036d6','#ffffff'],['#bf215c','#ffffff'],['#ffd238','#302000'],
  ['#006a88','#ffffff'],['#a63b11','#ffffff'],['#b4df60','#19361b'],['#48528f','#ffffff']
]
export const darkColors=[
  ['#78afff','#071d42'],['#ff985c','#351400'],['#40d4b3','#003329'],
  ['#bc9aff','#2b0957'],['#ff82af','#490623'],['#ffdb50','#302000'],
  ['#67dcf5','#072f4a'],['#ffab89','#511900'],['#b9e965','#122e12'],['#a5b1ff','#0c1942']
]
export function paletteVars(dark:boolean){
  return Object.fromEntries((dark?darkColors:lightColors).flatMap(([fill,text],i)=>
    [['--fill'+i,fill],['--text'+i,text]]))
}
