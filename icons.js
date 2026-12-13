const paths={
mic:'M8.5 5.5a3.5 3.5 0 0 1 7 0v5a3.5 3.5 0 0 1-7 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6',
home:'M3 10 12 3l9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
list:'M5 3h14v18l-3.5-2-3.5 2-3.5-2L5 21z M9 8h6m-6 5h4',
stats:'M10 3a9 9 0 1 0 11 11H10ZM14 2v8h8a9 9 0 0 0-8-8Z',
wallet:'M20 8V6H5a2 2 0 0 1 0-4h12v4M3 4v14q0 3 3 3h14v-4m1-6h-5a2 2 0 0 0 0 4h5z',
book:'M5 5q0-2 2-2h12v18H7a2 2 0 0 1-2-2zm14 12H7q-2 0-2 2m4-11h6',
down:'m6 9 6 6 6-6',back:'m15 6-6 6 6 6',next:'m9 6 6 6-6 6',plus:'M5 12h14M12 5v14',close:'M6 6l12 12M6 18 18 6',
eye:'M2 12Q12 -4 22 12 12 28 2 12Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
hide:'M3 3l18 18M3 8l-1 4q6 9 14 6M8 6q9-3 14 6l-3 4',
edit:'m4 16 13-13 4 4L8 20l-5 1zm10-10 4 4',
spark:'M10 3Q11 12 19 13 11 14 10 22 9 14 1 13 9 12 10 3ZM19 2v6m-3-3h6',
calendar:'M4 5h16v16H4zM4 10h16M8 3v4m8-4v4',
food:'M4 3v6q0 5 7 2V3M7.5 3v18M19 21V3q-5 3-4 11h4',
bag:'M5 8h14l2 13H3zM9 10V6a3 3 0 1 1 6 0v4',
car:'m4 10 2-6h12l2 6M3 10h18v8H3zm0 8v2m18-2v2M7 14h1m8 0h1',
game:'M8 6h8q4 0 5 6l1 5q0 5-6-1H8q-6 6-6 1l1-5q1-6 5-6ZM6 11h4m-2-2v4m7-1h.2M18 10h.2',
heart:'M12 21 4 13C-3 4 8-1 12 7 16-1 27 4 20 13Z',
other:'M5 12h.2m6.8 0h.2m6.8 0h.2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
coffee:'M3 7h14v6a7 6 0 0 1-14 0zm14 1h1q8 1 0 6h-1M3 22h16M7 2v2m5-2v2',
search:'M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0zm-2 5 6 6',
download:'M12 3v12m-5-5 5 5 5-5M4 15v6h16v-6',
check:'M4 12l5 5L20 6'
}
const icon=(name,size=20)=>`<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
const colors=['#ef9540','#9978e4','#5599e9','#1cb199','#e77298','#e06761','#c49737','#8696a3']
const badge=(i,n='')=>`<span class="badge" style="--color:${colors[i]}">${icon(/咖啡|星巴克/.test(n)?'coffee':['food','bag','car','home','game','heart','book','other'][i],21)}</span>`
