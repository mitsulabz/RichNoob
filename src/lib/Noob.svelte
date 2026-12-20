<script lang="ts">
  import {stages} from './game';
  let {level,left=0,mood=0,shiny=false,onTap,locked=false,mini=false,active=false}:
    {level:number;left?:number;mood?:number;shiny?:boolean;onTap?:()=>void;locked?:boolean;mini?:boolean;active?:boolean}=$props();
  const cash=$derived(Math.round(left*100));
  const bird = $derived(stages[level][0]);
  const c = $derived(stages[level][1].split(' ').map(hex => '#'+hex));
  const tempo = $derived([2.6,1.8,1.2,1.7,1.45,1.65,2.4,1.3,3,2,1.5,1.6,1.8,2,2.5,1.7,2,2.1,1.4,2.6][level]);
  const uid = $props.id();
  const size = $derived(Math.min(1, .76 + level*.02));
  const feathers = $derived(2 + Math.floor((level-5)/2));
  const spectrum = ['#ff1746','#ff6800','#ffcf00','#aaff00','#00ef72','#00fff2','#00aeff','#4850ff','#973aff','#ef19ff','#ff1580'];
  const gold = '#ffcb45';
  let taps = $state(0);
</script>

<button type="button" class:mini class:locked disabled={locked} aria-label={locked?'Oiseau inconnu':bird+' · Faire réagir l’oiseau'} onclick={() => {taps++;onTap?.()}}>
  {#key [level,cash,taps].join('/')}
  <svg style="--beat:{tempo}s" viewBox="0 0 320 190" aria-hidden="true">
    <defs>
      {#if level===19}
        {#each spectrum as hue,i}
          <linearGradient id={uid+'-plume-'+i} x2="0" y2="1">
            <stop stop-color="#fffad2"/><stop offset=".07" stop-color={hue}/>
            <stop offset=".48" stop-color={hue}/><stop offset="1" stop-color="#36169d"/>
          </linearGradient>
        {/each}
        <linearGradient id={uid+'-crown'} x2=".8" y2=".6">
          <stop stop-color="#ffac07"/><stop offset=".42" stop-color="#ffffae"/>
          <stop offset=".58" stop-color="#ffd900"/><stop offset="1" stop-color="#ff8a00"/>
        </linearGradient>
      {/if}
      <linearGradient id={uid+"-breast"} x2=".3" y2="1"><stop stop-color={c[0]}/><stop offset="1" stop-color={c[1]}/></linearGradient>
    </defs>
    {#if shiny}
      <defs>
        <linearGradient id={uid+'-prism'} x1="0" y1="0" x2="1" y2=".77">
          {#each ['#7252ff','#70caff','#67ffe4','#fff4a8','#ff97c5','#a088ff','#5deaff','#85ffbe','#fff193','#ff83ba','#8662ff'] as color,i}
            <stop offset={i/10} stop-color={color}/>
          {/each}
        </linearGradient>
        <radialGradient id={uid+'-depth'}>
          <stop stop-color="#fff" stop-opacity=".85"/>
          <stop offset=".62" stop-color="#faf5ff" stop-opacity=".14"/>
          <stop offset="1" stop-color="#3c187d" stop-opacity=".32"/>
        </radialGradient>
        <linearGradient id={uid+'-light'}>
          <stop stop-color="white" stop-opacity="0"/>
          <stop offset=".43" stop-color="#fff" stop-opacity=".65"/>
          <stop offset=".47" stop-color="#fff" stop-opacity=".1"/>
          <stop offset=".61" stop-color="#fff" stop-opacity=".82"/>
          <stop offset="1" stop-color="#fff" stop-opacity="0"/>
        </linearGradient>
        <clipPath id={uid+'-edge'}><rect x="4" y="4" width="312" height="182" rx="17"/></clipPath>
      </defs>
      <g class="foil">
        <rect x="1" y="1" width="318" height="188" rx="20" fill={`url(#${uid}-prism)`} stroke="#fff9" stroke-width="1.5"/>
        <g clip-path={`url(#${uid}-edge)`}>
          <rect x="-160" width="640" height="190" class="spectrum" fill={`url(#${uid}-prism)`}/>
          <rect width="320" height="190" fill={`url(#${uid}-depth)`}/>
          {#each Array(26) as _,i}
            <circle cx={(i*137+17)%317} cy={(i*i*31+29)%189} r={1+i%5} fill="white" opacity={.22+(i%4)*.15}/>
          {/each}
          <g class="sweep">
            <path transform="skewX(-32)" d="M0 0h105v190H0Z" fill={`url(#${uid}-light)`}/>
            <path transform="skewX(-32)" d="M120 0h4v190h-4Z" fill="#ffffff85"/>
          </g>
        </g>
        <rect x="5" y="5" width="310" height="180" rx="16" stroke="#fff9" stroke-width="1.5" fill="none"/>
      </g>
    {/if}
    <g class:rare={shiny}>
    <g transform="translate(160 177) scale({size}) translate(-160 -177)" style="filter:saturate({Math.min(1.23,.2+.073*level)})">
    <ellipse cx="160" cy="177" rx="64" ry="6" fill="#121633" opacity=".22"/>
    {#if level===19}
      <g class="fan">
        <path d="M13 154a147 145 0 0 1 294 0Z" fill="#7533fb" opacity=".55"/>
        {#each [0,1] as row}
          {#each Array(row ? 10 : 11) as _, j}
            <g transform="translate(160 156) rotate({(j-(row?4.5:5))*17}) scale({row?.74:1})">
              <g class="feather" style="--angle:{(j-(row?4.5:5))*-14}deg">
                <path d="M0 0Q-48-144 0-151Q48-144 0 0" fill={`url(#${uid}-plume-${j+row})`} stroke="#fff4ad" stroke-width="1.5"/>
                <path d="M0 0V-116m0 53-11-18m11 10 13-21M0-82l-15-17m15 8 15-15" stroke="#fff9cd" stroke-width="2" fill="none" opacity=".65"/>
                <ellipse cy="-124" rx="15" ry="21" fill="#fff9af"/>
                <ellipse cy="-123" rx="13" ry="18" fill={spectrum[j+row]}/>
                <ellipse cy="-120" rx="9" ry="12" fill="#221060"/>
                <circle cx="-3" cy="-125" r="3.5" fill="white"/>
                <g transform="translate(-3 -125)">
                  <path class="glint" style="animation-delay:{j*.16+row*.36}s" d="M0-22Q2-2 17 0Q2 2 0 22Q-2 2-17 0Q-2-2 0-22" fill="white"/>
                </g>
              </g>
            </g>
          {/each}
        {/each}
      </g>
    {:else if level>=16}
      {#each [-1,1] as side}
        <g transform="translate(160 0) scale({side} 1)">
          <g class="train">
            {#each [0,1,2,3] as j}
              <g transform="rotate({-j*13} 22 148)">
                {#if level===18}
                  <path d="M22 150Q112 160 131 88L113 99Q129 69 115 44Q94 90 76 81Q83 104 22 150" fill={['#dd193c','#ff491a','#ff9318','#ffe24b'][j]}/>
                  <path d="M30 147Q105 138 113 86Q97 116 30 147" fill="#fff49b"/>
                {:else if level===17}
                  <path d="M24 144Q129 175 140 94Q104 129 24 144" fill={['#b62194','#ff5087','#ff9146','#ffdb5b'][j]}/>
                  <path d="M28 144Q122 154 135 97" fill="none" stroke="#fff1b1" stroke-width="2"/>
                {:else}
                  <path d="M28 132Q92 95 129 137T147 132Q143 174 119 151T28 149" fill={['#0ca381','#04e3aa','#007ca0','#0bb28f'][j]}/>
                  <path d="M49 129Q91 110 128 144" stroke={gold} stroke-width="2.5" fill="none"/>
                  <path d="M123 139 141 137 134 153 119 147Z" fill={gold}/>
                  <circle cx="130" cy="145" r="4" fill="#084685"/>
                {/if}
              </g>
            {/each}
          </g>
        </g>
      {/each}
    {:else if level<5}
      <g transform="translate(160 145) scale({.67+level*.075})">
        <g class="tail">
          {#if level===4}
            <path d="M0-22Q-65 0-98-28L-62 0-99 31Q-52 15 0 14" fill={c[2]}/>
          {:else}
            {#each [0,1] as k}
              <path transform="rotate({k*13})" d="M0-12Q-55-26-96 13L-84 11-90 23Q-50 30 0 8" fill={k?c[0]:c[2]}/>
            {/each}
          {/if}
        </g>
      </g>
    {:else}
      <!-- La queue s’allonge et s’ouvre avec le solde. -->
      {#each [-1,1] as side}
        <g transform="translate(160 151) scale({side} 1)">
          <g class="tail">
            {#each Array(feathers) as _,j}
              {@const length = 76+(level-5)*5.7-j*1.6}
              <g transform="rotate({10-j*(13+(level-5)*4.9)/(feathers-1)}) scale({length/100} {Math.min(1,.7+level*.025)})">
                <path d="M0 0Q52-29 100-6Q91 19 0 8Z" fill={[c[2],c[0],c[3],c[1]][j%4]} stroke={c[2]} stroke-width="1.5"/>
                <path d="M29 2Q68-4 93-5" fill="none" stroke={level>=12?gold:'#fff'} stroke-opacity={level>=12?.74:.34} stroke-width="2"/>
                {#if level>=9}
                  <ellipse cx="87" cy="-5" rx={level-5} ry={level-6} fill={level>=12?gold:c[3]}/>
                  {#if level>=13}<circle cx="87" cy="-5" r="4" fill={c[2]}/>{/if}
                {/if}
              </g>
            {/each}
          </g>
        </g>
      {/each}
    {/if}
    {#each [-1,1] as side}
      <path d="M{160+side*16} 158v15l{side*10} 2m{-side*10}-2-3 3" fill="none" stroke="#eb8737" stroke-width="7" stroke-linecap="round"/>
    {/each}
    <g class="hop">
      <g class="body">
        <path d="M130 91C92 148 121 170 160 170S228 148 190 91Z" fill={`url(#${uid}-breast)`} stroke={c[2]} stroke-width="3"/>
        <ellipse cx="160" cy="144" rx="29" ry="22" fill={c[1]}/>
        <path d="M135 111Q160 146 185 111" fill={c[3]}/>
        {#each [-1,1] as side}
          <g transform="translate(160 0) scale({side} 1)">
            <g class="wing">
              <path d="M31 106Q61 111 59 153Q21 147 31 106" fill={c[2]} stroke={c[2]} stroke-width="3"/>
              <path d="M30 109Q56 110 56 136Q40 138 29 120" fill={level===15?'#3ad794':c[0]}/>
              <path d="M33 123q7 8 21 6m-15 5 15 5" stroke={level===0?'#344158':c[3]} stroke-width="4" fill="none" stroke-linecap="round"/>
            </g>
          </g>
        {/each}
        {#if level===8 || level===1 || level===12}
          {#each [-1,0,1] as x}
            <path d="M{155+x*13} 137l5 6 5-6m-10 11 5 6 5-6" stroke={c[2]} opacity=".55" fill="none" stroke-width="3"/>
          {/each}
        {:else if level===6}
          <path d="M126 111Q160 139 194 111" stroke="#fff" stroke-width="8" fill="none"/>
        {:else if level===3}
          <ellipse cx="160" cy="119" rx="28" ry="31" fill="#ff6527"/>
        {/if}
        {#if level<3}
          <g transform="rotate(-16 158 146)" stroke="#594d48" stroke-width="2">
            <rect x="144" y="134" width="28" height="22" rx="2" fill="#c59b74"/>
            <path d="M148 130v9m9-9v9m8-9v9m-25 3h8m-8 7h8m17 3v8"/>
          </g>
        {:else if level===3}
          <path d="M129 130L147 148 157 137 139 119Z" fill="#ffe4ba" stroke="#613729" stroke-width="2"/>
          <path d="M138 131l9 5m-3-7-4 9" stroke="#b15942" stroke-width="3"/>
        {:else if level<7}
          <path d="M135 115Q146 146 117 155L130 158 132 166Q158 149 155 124" fill={level<5?'#99644b':'#e74335'}/>
          <path d="M125 114Q160 135 195 114L193 128Q160 147 127 128Z" fill={level<5?'#b9845f':'#fc633b'}/>
          <path d="M131 120l3 11m6-8 3 12" stroke="#ffdfa1" stroke-width="4"/>
        {:else if level<11}
          <g transform="translate(160 131) scale({.74+(level-7)*.12})">
            <path d="M0 0Q-32-26-26 0Q-32 26 0 0Q32 26 26 0Q32-26 0 0" fill={['#be344b','#702e96','#039ba5','#ff395b'][level-7]} stroke="#35233b" stroke-width="2"/>
            <circle r="7" fill={level<9?'#fff5cd':gold} stroke="#432a37" stroke-width="2"/>
          </g>
        {:else}
          <path d="M126 116Q160 164 194 116" stroke="#713613" stroke-width="8" fill="none"/>
          <path d="M126 116Q160 164 194 116" stroke={gold} stroke-width="6" stroke-dasharray="4 2" fill="none"/>
          <g transform="translate(160 145) scale({Math.min(1.15,.62+(level-11)*.1)})">
            {#if level<14}
              <circle r="13" fill={gold} stroke="#a26219" stroke-width="3"/>
              <path d="M-6 0L0-7 6 0 0 7Z" fill="#fff2a1"/>
            {:else}
              <path d="M-14-4-8-11H8L14-4 0 13Z" stroke={gold} stroke-width="4" fill={level<16?'#29edce':'#65deff'}/>
              <path d="M-11-4H11M-5-9 0 9 5-9" fill="none" stroke="white" stroke-width="2"/>
            {/if}
          </g>
        {/if}
        <g class="head">
          {#if level===19}
            <g stroke="#8c410a" stroke-width="2.5" stroke-linejoin="round">
              <path d="M132 55L123 20 145 34 160 10 175 34 197 20 188 55Z" fill={`url(#${uid}-crown)`}/>
              <path d="M131 48Q160 42 189 48V56Q160 50 131 56Z" fill="#ffec62"/>
              <path d="M160 24l9 12-9 12-9-12Z" fill="#ff1674" stroke="#fff8b6"/>
              <circle cx="158" cy="33" r="2" fill="white" stroke="none"/>
              {#each [123,160,197] as x}
                <circle cx={x} cy={x===160?10:20} r="5" fill="#ffffa6"/>
              {/each}
            </g>
          {:else if [12,13,16,17].includes(level)}
            <g class="crest">
              {#each [-3,-2,-1,0,1,2,3] as k}
                <g transform="rotate({k*(level===13?10:17)+(level===13?26:0)} 160 68)">
                  <ellipse cx="160" cy="42" rx="8" ry="29" fill={level===13?'#ffcd1b':c[0]} stroke={c[2]} stroke-width="1.5"/>
                  <ellipse cx="160" cy="20" rx="5" ry="7" fill={level===12?c[2]:c[3]}/>
                </g>
              {/each}
            </g>
          {:else if level===8}
            <path d="M119 82L108 29 159 61 212 29 201 82" fill={c[2]}/>
            <path d="M125 71L117 45 148 67M195 71L203 45 172 67" fill={c[3]}/>
          {:else if level===18}
            <path d="M131 58Q125 39 138 23L148 38Q145 21 171 8Q167 33 189 24L181 59" fill="#ff7724"/>
            <path d="M147 52L162 23 167 41 179 36 168 58" fill="#ffeb50"/>
          {:else if level===7 || level===11 || level===10}
            <path d="M129 62Q138 36 192 22L182 39 202 37 178 63" fill={level===7?c[3]:c[0]}/>
          {:else}
            <path d="M146 54Q138 36 151 42L163 49Q180 27 179 49L166 62" fill={c[0]}/>
          {/if}
          <rect x="114" y="46" width="92" height="75" rx="37" fill={c[0]} stroke={c[2]} stroke-width="3"/>
          {#if level===5}
            <path d="M118 70Q160 49 202 70" fill="none" stroke="white" stroke-width="8"/>
          {:else if level===1 || level===10}
            <path d="M132 56Q143 63 146 76L152 48H168L174 76Q179 62 188 56" fill={c[3]}/>
          {:else if level===7}
            <path d="M132 57Q160 31 188 57L160 70Z" fill="#ff304c"/>
          {/if}
          {#if level===0}
            <path d="M125 106Q155 130 195 106Q160 146 125 106" fill="#38ab9d"/>
            <path d="M136 117Q158 133 182 117Q160 142 136 117" fill="#916cba"/>
          {/if}
          {#each [-1,1] as side}
            <g transform="translate(160 0) scale({side} 1)">
              {#if ![0,2,6,8,11,18].includes(level)}
                <path d="M5 92Q14 61 43 75Q46 106 18 111Z" fill={level===1?'#ffe3bd':'#fff9ec'}/>
              {/if}
              {#if level===8}
                <circle cx="21" cy="85" r="22" fill="#ffdc99" stroke={c[2]} stroke-width="3"/>
              {:else if level===11 || level===4}
                <path d="M0 78L43 65Q48 102 0 111" fill="#211935"/>
              {:else if level===18}
                <path d="M5 88L55 52Q48 95 5 104" fill="#ffdc33"/>
              {/if}
              {#if mood>0 || (!active && [12,15,17].includes(level))}
                <path d="M10 88Q20 67 32 88" stroke="white" stroke-width="12" stroke-linecap="round" fill="none"/>
                <path d="M10 88Q20 67 32 88" stroke="#241934" stroke-width="7" stroke-linecap="round" fill="none"/>
              {:else}
              <g class="blink">
                <circle cx="21" cy="85" r="14" fill={level===0||level===8?'#ffb745':'white'}/>
                <circle cx="20" cy={mood<0||(!active && level<5)?89:85} r={level<5?9:10.5} fill="#12182d"/>
                <circle cx="17" cy={mood<0||(!active && level<5)?85:81} r={level>=9?5:3} fill="white"/>
                <circle cx="24" cy="89" r="1.8" fill="#a2ecff"/>
              </g>
              {/if}
              {#if mood<0 || (!active && level<6)}
                <path d="M9 65l24 {mood<0?13:13-level*2}" stroke="#342e39" stroke-width="5" stroke-linecap="round"/>
              {:else if level>=9 && level!==12}
                <path d="M12 67q8-8 17-3" stroke="#351f38" stroke-width="3.5" fill="none" stroke-linecap="round"/>
              {/if}
              <ellipse cx="32" cy="101" rx="7" ry="3.5" fill="#ff907a" opacity=".85"/>
            </g>
          {/each}
          {#if mood===-2 || (!active && level<3)}
            <path class="tear" d="M133 94Q118 113 133 114Q148 113 133 94" fill="#62ceff" stroke="#ebfbff" stroke-width="2"/>
          {:else if level===8 || level===11}
            <circle cx="181" cy="85" r="18" stroke={gold} stroke-width="4" fill="none"/>
            <path d="M199 86Q214 126 186 129" fill="none" stroke={gold} stroke-width="3" stroke-dasharray="3 2"/>
          {/if}
          {#if level===6}
            <path d="M142 96Q160 89 178 96Q201 114 160 116Q119 114 142 96" fill="#ffbe24" stroke="#cb7020" stroke-width="2"/>
            <path d="M139 106Q160 113 181 106" stroke="#ad5115" stroke-width="2" fill="none"/>
          {:else if level===14}
            <path d="M149 99Q169 84 217 95Q243 100 243 131Q217 111 157 119Z" fill="#ffc632" stroke="#302239" stroke-width="3"/>
            <path d="M162 115Q204 97 231 111L231 122Q204 110 162 118" fill="#ff6825"/>
            <path d="M216 95Q243 99 243 131L215 118Z" fill="#2f2338"/>
          {:else if level===9}
            <path d="M140 96Q166 82 188 116L153 119Z" fill="#ff5c24" stroke="#572733" stroke-width="2"/>
            <path d="M150 97L158 117M159 97L169 116" stroke="#ffcd33" stroke-width="5"/>
          {:else if [7,10,12].includes(level)}
            <path d="M149 98L171 98L{level===12?202:176} {level===10?146:134}Z" fill={c[4]}/>
          {:else if level===15 || level===13}
            <path d="M144 98Q160 76 176 98Q175 118 155 121Q162 106 144 98" fill={c[4]} stroke={c[2]} stroke-width="2"/>
          {:else}
            <path d={level>=9?'M145 98Q160 132 175 98Z':'M147 99L160 113L173 99'} fill={level>=9?'#762134':'#d56434'}/>
            {#if level>=9}<ellipse cx="160" cy="111" rx="7" ry="3" fill="#ff7983"/>{/if}
            <path d="M146 99Q160 81 174 99L160 104Z" fill={c[4]}/>
          {/if}
        </g>
      </g>
    </g>
    </g>
    {#if level>=11}
      {#each [[73,45],[241,65],[220,25],[91,109],[263,126],[45,87],[106,19],[285,76],[18,120]].slice(0,level-10) as p,j}
        <g transform="translate({p[0]} {p[1]})"><path class="spark" style="animation-delay:{-j*.37}s" d="M0-12Q1-1 9 0Q1 1 0 12Q-1 1-9 0Q-1-1 0-12" fill="#ffe27a"/></g>
      {/each}
    {/if}
    </g>
    {#if shiny}
      {#each [[32,50,1],[74,24,.55],[248,31,.85],[292,105,.65],[268,157,1],[54,144,.72],[99,164,.47],[220,77,.46]] as star,i}
        <g transform="translate({star[0]} {star[1]}) scale({star[2]})">
          <g class="twinkle" style="animation-delay:{-i*.59}s">
            <path d="M0-24 3-5 12-12 5-3 22 0 5 3 12 12 3 5 0 24-3 5-12 12-5 3-22 0-5-3-12-12-3-5Z" fill="white" stroke={`url(#${uid}-prism)`} stroke-width="1.3"/>
            <circle r="5" fill="#fff"/>
          </g>
        </g>
      {/each}
    {/if}
  </svg>
  {/key}
  <span>{locked?'???':bird}{shiny?' ✧ Shiny':''}</span> <small>{level+1} / {stages.length}</small>
</button>

<style>
  button {display:block;width:100%;padding:0;border:none;background:none;cursor:pointer;color:var(--c-text);font-size:13px;font-weight:700;text-align:center;-webkit-tap-highlight-color:transparent}
  svg {display:block;width:100%;height:clamp(150px,25svh,228px);overflow:visible}
  .mini svg {height:auto;max-height:105px}
  .mini {font-size:11px}
  .mini small {display:block}
  .locked svg {filter:brightness(0) opacity(.36) drop-shadow(0 0 2px #aaa)}
  .rare {filter:drop-shadow(0 0 1.5px white) drop-shadow(0 3px 4px #27115b70)}
  .foil ~ .rare {isolation:isolate}
  .spectrum {animation:prism 6s ease-in-out infinite alternate}
  .sweep {animation:sweep 4.6s ease-in-out infinite}
  .twinkle {filter:drop-shadow(0 0 4px white);animation:twinkle 2.7s ease-in-out infinite}
  .foil + .rare {transform-origin:160px 95px;transform:scale(.94)}
  @keyframes prism {from{transform:translateX(-118px)}to{transform:translateX(118px)}}
  @keyframes sweep {0%,12%{transform:translateX(-110px)}78%,100%{transform:translateX(455px)}}
  @keyframes twinkle {0%,100%{opacity:.52;transform:scale(.48)}45%{opacity:1;transform:scale(1.12)}}
  .body {transform-origin:160px 168px;animation:breathe var(--beat) ease-in-out infinite}
  .head {transform-origin:160px 109px;animation:tilt 5s ease-in-out infinite}
  .blink {transform-origin:21px 85px;animation:blink 4s infinite}
  .wing {transform-origin:33px 111px;animation:flap .32s ease-in-out 2,wave 3s .68s ease-in-out infinite}
  .hop {animation:jump .65s ease-out}
  small {margin-left:5px;color:var(--c-text2);font-weight:500}
  .train {transform-origin:22px 148px;animation:wave var(--beat) ease-in-out infinite}
  .crest {transform-origin:160px 68px;animation:wave 1.4s ease-in-out infinite}
  .tear {animation:drip 2.5s ease-in infinite}
  @keyframes drip {0%{opacity:0}25%,65%{opacity:1}100%{transform:translateY(25px);opacity:0}}
  .tail {transform-origin:0 0;animation:wave var(--beat) ease-in-out infinite}
  .fan {filter:drop-shadow(0 0 4px #ffed8cc9) drop-shadow(0 0 9px #ad60ff99)}
  .glint {opacity:0;animation:flash 3.8s ease-in-out infinite}
  @keyframes flash {0%,18%,100%{opacity:0;transform:scale(.25)} 9%{opacity:1;transform:scale(1.1)}}
  .fan {transform-origin:160px 156px;animation:wave 4s ease-in-out infinite alternate}
  .feather {animation:unfold .9s ease-out}
  .spark {animation:shine 1.8s ease-in-out infinite}
  @keyframes unfold {from {transform:rotate(var(--angle)) scale(.48)}}
  @keyframes breathe {50%{transform:scale(1.02,.96)}}
  @keyframes wave {50%{transform:rotate(-5deg)}}
  @keyframes tilt {20%,40%{transform:rotate(9deg) translateY(-3px)} 65%,80%{transform:rotate(-7deg)}}
  @keyframes blink {0%,45%,50%,100%{transform:scaleY(1)} 47%{transform:scaleY(.04)}}
  @keyframes flap {50%{transform:rotate(-80deg)}}
  @keyframes jump {40%{transform:translateY(-21px)} 80%{transform:translateY(-5px)}}
  @keyframes shine {50%{opacity:.1;transform:scale(.3)}}
  @media(prefers-reduced-motion:reduce){svg *{animation:none}}
</style>
