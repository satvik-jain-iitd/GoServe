#!/bin/sh
cd /home/claude/work/build
for s in zma zmb story2 st sl nw story ways2 zn zn1 zn2 zq zp zt1 zt2 zt3 zt4 zt5 zt6 zt7 zt8 zt9 zz1 zz2 zz2x zz3 zu1 top fin pay2 pay m22 m23 bar bar2 nt0 nt1 nt2 nt3 ny w22 s011 lg fo zparts aia aik air air2 zmd zmk zmr; do echo "== $s $(date +%H:%M:%S)" >> allref.log; T=1500 N=8 ./ref.sh $s >> allref.log 2>&1; done; echo ALLDONE >> allref.log
