#!/bin/sh
cd /home/claude/work/build; : > allref.log
for s in rd ad ph zo aic aia aik air air2 zma zmb zmd zmk zmr zp zt1 zt2 zt3 zt4 zt5 zt6 zt7 zt8 zt9 zz1 zz2 zz2x zz3 zu1 zq zn zn1 zn2 zparts story story2 sl st top fin pay2 pay m22 m23 ways2 nt0 nt1 nt2 nt3 nw ny w22 s011 lg fo bar bar2; do echo "== $s $(date +%H:%M:%S)" >> allref.log; T=1500 N=8 ./ref.sh $s >> allref.log 2>&1; done; echo ALLDONE >> allref.log
