import type { HistChipInput } from './types';

export const CHIPS_X86: HistChipInput[] = [
  {"co":"cirix","y":1992,"m":6,"name":"Cx-486SLC","ref":"Cyrix Cx486SLC","nm":800,"T":600000,"die":0,"mhz":25,"cores":1,"thr":1,"l1":1,"l2":0,"l3":0,"tdp":2,"price":119,"seg":"low","flags":"ps","src":"Cyrix_Cx486SLC"},
  {"co":"cirix","y":1993,"m":10,"name":"Cx-486DX-40","ref":"Cyrix Cx486DX-40","nm":650,"T":1100000,"die":0,"mhz":40,"cores":1,"thr":1,"l1":8,"l2":0,"l3":0,"tdp":3,"price":150,"seg":"low","flags":"ps","src":"Cyrix_Cx486"},
  {"co":"cirix","y":1996,"m":2,"name":"6x86 PR166+","ref":"Cyrix 6x86 PR166+","nm":650,"T":3000000,"die":394,"mhz":133,"cores":1,"thr":1,"l1":16,"l2":0,"l3":0,"tdp":21,"price":450,"seg":"mid","flags":"s","src":"Cyrix_6x86"},
  {"co":"cirix","y":1997,"m":5,"name":"6x86MX PR233","ref":"Cyrix 6x86MX PR233","nm":350,"T":6500000,"die":197,"mhz":188,"cores":1,"thr":1,"l1":64,"l2":0,"l3":0,"tdp":20,"price":192,"seg":"low","flags":"p","src":"Cyrix_6x86"},
  {"co":"cirix","y":1998,"m":6,"name":"M-II 300","ref":"Cyrix MII 300","nm":250,"T":6500000,"die":0,"mhz":233,"cores":1,"thr":1,"l1":64,"l2":0,"l3":0,"tdp":22,"price":100,"seg":"low","flags":"ps","src":"Cyrix_6x86"},
  {"co":"nexgem","y":1994,"m":3,"name":"Nx-586 P90","ref":"NexGen Nx586 P90","nm":500,"T":3500000,"die":196,"mhz":84,"cores":1,"thr":1,"l1":32,"l2":0,"l3":0,"tdp":10,"price":466,"seg":"mid","flags":"p","src":"NexGen"},
  {"co":"nexgem","y":1995,"m":6,"name":"Nx-586 P120","ref":"NexGen Nx586 P120","nm":500,"T":3500000,"die":196,"mhz":111,"cores":1,"thr":1,"l1":32,"l2":0,"l3":0,"tdp":15,"price":310,"seg":"mid","flags":"p","src":"NexGen"},
  {"co":"ibn","y":1993,"m":10,"name":"PowerPS 601","ref":"PowerPC 601","nm":600,"T":2800000,"die":121,"mhz":66,"cores":1,"thr":1,"l1":32,"l2":0,"l3":0,"tdp":9,"price":450,"seg":"high","flags":"p","src":"PowerPC_600"},
  {"co":"ibn","y":1994,"m":6,"name":"PowerPS 603","ref":"PowerPC 603","nm":500,"T":1600000,"die":84.76,"mhz":80,"cores":1,"thr":1,"l1":16,"l2":0,"l3":0,"tdp":3,"price":165,"seg":"mid","flags":"p","src":"PowerPC_600"},
  {"co":"ibn","y":1997,"m":11,"name":"PowerPS 750 G3","ref":"PowerPC 750 (G3)","nm":250,"T":6350000,"die":67,"mhz":233,"cores":1,"thr":1,"l1":64,"l2":0,"l3":0,"tdp":5.7,"price":250,"seg":"mid","flags":"p","src":"PowerPC_7xx"},
  {"co":"ibn","y":2003,"m":6,"name":"PowerPS 970 G5","ref":"PowerPC 970 (G5)","nm":130,"T":58000000,"die":118,"mhz":1800,"cores":1,"thr":1,"l1":96,"l2":512,"l3":0,"tdp":42,"price":400,"seg":"high","flags":"p","src":"PowerPC_970"},
  {"co":"ibn","y":2005,"m":7,"name":"PowerPS 970MP","ref":"PowerPC 970MP","nm":90,"T":183000000,"die":154,"mhz":2000,"cores":2,"thr":2,"l1":96,"l2":2048,"l3":0,"tdp":100,"price":500,"seg":"high","flags":"p","src":"PowerPC_970"},
  {"co":"viya","y":2000,"m":2,"name":"Cirix III 533","ref":"VIA Cyrix III (Samuel)","nm":180,"T":11300000,"die":75,"mhz":533,"cores":1,"thr":1,"l1":128,"l2":0,"l3":0,"tdp":11,"price":85,"seg":"low","flags":"p","src":"VIA_C3"},
  {"co":"viya","y":2001,"m":6,"name":"C-3 800","ref":"VIA C3 800 (Ezra)","nm":130,"T":15400000,"die":52,"mhz":800,"cores":1,"thr":1,"l1":128,"l2":64,"l3":0,"tdp":7,"price":60,"seg":"low","flags":"p","src":"VIA_C3"},
  {"co":"viya","y":2003,"m":3,"name":"C-3 1000","ref":"VIA C3 1 GHz (Nehemiah)","nm":130,"T":20500000,"die":52,"mhz":1000,"cores":1,"thr":1,"l1":128,"l2":64,"l3":0,"tdp":11,"price":50,"seg":"low","flags":"p","src":"VIA_C3"},
  {"co":"viya","y":2005,"m":5,"name":"C-7 1500","ref":"VIA C7 1.5 GHz","nm":90,"T":26000000,"die":30,"mhz":1500,"cores":1,"thr":1,"l1":128,"l2":128,"l3":0,"tdp":12,"price":45,"seg":"emb","flags":"p","src":"VIA_C7"},
  {"co":"viya","y":2008,"m":5,"name":"Nanu L2100","ref":"VIA Nano L2100","nm":65,"T":94000000,"die":63,"mhz":1800,"cores":1,"thr":1,"l1":128,"l2":1024,"l3":0,"tdp":25,"price":50,"seg":"emb","flags":"p","src":"VIA_Nano"},
  {"co":"viya","y":2011,"m":3,"name":"Nanu X2 L4350","ref":"VIA Nano X2 L4350","nm":40,"T":0,"die":66,"mhz":1600,"cores":2,"thr":2,"l1":128,"l2":2048,"l3":0,"tdp":27,"price":60,"seg":"emb","flags":"ps","src":"VIA_Nano"},
  {"co":"transmeda","y":2000,"m":1,"name":"Krusoe TM5400","ref":"Transmeta Crusoe TM5400","nm":180,"T":36800000,"die":73,"mhz":600,"cores":1,"thr":1,"l1":128,"l2":256,"l3":0,"tdp":2,"price":119,"seg":"emb","flags":"p","src":"Transmeta_Crusoe"},
  {"co":"transmeda","y":2004,"m":1,"name":"Effyceon TM8600","ref":"Transmeta Efficeon TM8600","nm":130,"T":0,"die":119,"mhz":1000,"cores":1,"thr":1,"l1":192,"l2":1024,"l3":0,"tdp":7,"price":200,"seg":"low","flags":"p","src":"Transmeta_Efficeon"}
];
