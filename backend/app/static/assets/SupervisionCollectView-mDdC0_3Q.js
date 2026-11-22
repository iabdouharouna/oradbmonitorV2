import{B as $,O,D as V,p as o,c,z as m,K as x,q as y,t as l,f as u,d as B,u as z,o as N,a as n,b as s,g as f,J as _,e as S,s as I,w as T,j as P,x as D,v as E,m as h,_ as j}from"./index-CPsLg2Mn.js";import{g as R}from"./targets-D_2OBLNO.js";var q=`
    .p-progressbar {
        display: block;
        position: relative;
        overflow: hidden;
        height: dt('progressbar.height');
        background: dt('progressbar.background');
        border-radius: dt('progressbar.border.radius');
    }

    .p-progressbar-value {
        margin: 0;
        background: dt('progressbar.value.background');
    }

    .p-progressbar-label {
        color: dt('progressbar.label.color');
        font-size: dt('progressbar.label.font.size');
        font-weight: dt('progressbar.label.font.weight');
    }

    .p-progressbar-determinate .p-progressbar-value {
        height: 100%;
        width: 0%;
        position: absolute;
        display: none;
        display: flex;
        align-items: center;
        justify-content: center;
        overflow: hidden;
        transition: width 1s ease-in-out;
    }

    .p-progressbar-determinate .p-progressbar-label {
        display: inline-flex;
    }

    .p-progressbar-indeterminate .p-progressbar-value::before {
        content: '';
        position: absolute;
        background: inherit;
        inset-block-start: 0;
        inset-inline-start: 0;
        inset-block-end: 0;
        will-change: inset-inline-start, inset-inline-end;
        animation: p-progressbar-indeterminate-anim 2.1s cubic-bezier(0.65, 0.815, 0.735, 0.395) infinite;
    }

    .p-progressbar-indeterminate .p-progressbar-value::after {
        content: '';
        position: absolute;
        background: inherit;
        inset-block-start: 0;
        inset-inline-start: 0;
        inset-block-end: 0;
        will-change: inset-inline-start, inset-inline-end;
        animation: p-progressbar-indeterminate-anim-short 2.1s cubic-bezier(0.165, 0.84, 0.44, 1) infinite;
        animation-delay: 1.15s;
    }

    @keyframes p-progressbar-indeterminate-anim {
        0% {
            inset-inline-start: -35%;
            inset-inline-end: 100%;
        }
        60% {
            inset-inline-start: 100%;
            inset-inline-end: -90%;
        }
        100% {
            inset-inline-start: 100%;
            inset-inline-end: -90%;
        }
    }
    @-webkit-keyframes p-progressbar-indeterminate-anim {
        0% {
            inset-inline-start: -35%;
            inset-inline-end: 100%;
        }
        60% {
            inset-inline-start: 100%;
            inset-inline-end: -90%;
        }
        100% {
            inset-inline-start: 100%;
            inset-inline-end: -90%;
        }
    }

    @keyframes p-progressbar-indeterminate-anim-short {
        0% {
            inset-inline-start: -200%;
            inset-inline-end: 100%;
        }
        60% {
            inset-inline-start: 107%;
            inset-inline-end: -8%;
        }
        100% {
            inset-inline-start: 107%;
            inset-inline-end: -8%;
        }
    }
    @-webkit-keyframes p-progressbar-indeterminate-anim-short {
        0% {
            inset-inline-start: -200%;
            inset-inline-end: 100%;
        }
        60% {
            inset-inline-start: 107%;
            inset-inline-end: -8%;
        }
        100% {
            inset-inline-start: 107%;
            inset-inline-end: -8%;
        }
    }
`,A={root:function(t){var d=t.instance;return["p-progressbar p-component",{"p-progressbar-determinate":d.determinate,"p-progressbar-indeterminate":d.indeterminate}]},value:"p-progressbar-value",label:"p-progressbar-label"},J=$.extend({name:"progressbar",style:q,classes:A}),K={name:"BaseProgressBar",extends:O,props:{value:{type:Number,default:null},mode:{type:String,default:"determinate"},showValue:{type:Boolean,default:!0}},style:J,provide:function(){return{$pcProgressBar:this,$parentInstance:this}}},C={name:"ProgressBar",extends:K,inheritAttrs:!1,computed:{progressStyle:function(){return{width:this.value+"%",display:"flex"}},indeterminate:function(){return this.mode==="indeterminate"},determinate:function(){return this.mode==="determinate"},dataP:function(){return V({determinate:this.determinate,indeterminate:this.indeterminate})}}},M=["aria-valuenow","data-p"],F=["data-p"],G=["data-p"],H=["data-p"];function L(e,t,d,g,v,i){return o(),c("div",m({role:"progressbar",class:e.cx("root"),"aria-valuemin":"0","aria-valuenow":e.value,"aria-valuemax":"100","data-p":i.dataP},e.ptmi("root")),[i.determinate?(o(),c("div",m({key:0,class:e.cx("value"),style:i.progressStyle,"data-p":i.dataP},e.ptm("value")),[e.value!=null&&e.value!==0&&e.showValue?(o(),c("div",m({key:0,class:e.cx("label"),"data-p":i.dataP},e.ptm("label")),[x(e.$slots,"default",{},function(){return[y(l(e.value+"%"),1)]})],16,G)):u("",!0)],16,F)):i.indeterminate?(o(),c("div",m({key:1,class:e.cx("value"),"data-p":i.dataP},e.ptm("value")),null,16,H)):u("",!0)],16,M)}C.render=L;const Q={class:"collect-page"},U={class:"collect-card"},W={class:"collect-sub"},X={key:0},Y={class:"collect-steps"},Z={class:"step"},ee={key:1,class:"collect-actions"},ne=B({__name:"SupervisionCollect",setup(e){const{t}=z(),d=D(),g=E(),v=String(d.params.targetId||""),i=h(""),b=h(""),a=h("collecting");async function w(p){return new Promise(r=>setTimeout(r,p))}async function k(){b.value="",a.value="collecting";try{if(!v)throw new Error(t("supervisionOverview.collect.missingTarget"));R(v).then(p=>{i.value=p.name}).catch(()=>{}),await w(1800),a.value="processing",await w(1200),await g.replace({name:"supervision-overview",params:{targetId:v}})}catch(p){a.value="error",b.value=p instanceof Error?p.message:t("common.error")}}return N(()=>{k()}),(p,r)=>(o(),c("section",Q,[n("div",U,[r[4]||(r[4]=n("div",{class:"collect-icon"},[n("i",{class:"pi pi-sync pi-spin"})],-1)),n("h1",null,l(s(t)("supervisionOverview.collect.title")),1),n("p",W,[y(l(a.value==="processing"?s(t)("supervisionOverview.collect.processing"):s(t)("supervisionOverview.collect.collecting"))+" ",1),i.value?(o(),c("strong",X," — "+l(i.value),1)):u("",!0)]),f(s(C),{mode:"indeterminate",class:"collect-progress"}),n("div",Y,[n("div",{class:_(["step",{active:a.value==="collecting",done:a.value==="processing"||a.value==="error"}])},[r[1]||(r[1]=n("i",{class:"pi pi-download"},null,-1)),n("span",null,l(s(t)("supervisionOverview.collect.stepCollect")),1)],2),n("div",{class:_(["step",{active:a.value==="processing",done:!1}])},[r[2]||(r[2]=n("i",{class:"pi pi-cog"},null,-1)),n("span",null,l(s(t)("supervisionOverview.collect.stepProcess")),1)],2),n("div",Z,[r[3]||(r[3]=n("i",{class:"pi pi-chart-bar"},null,-1)),n("span",null,l(s(t)("supervisionOverview.collect.stepDashboard")),1)])]),a.value==="error"?(o(),S(s(I),{key:0,severity:"error",closable:!1,class:"collect-error"},{default:T(()=>[y(l(b.value),1)]),_:1})):u("",!0),a.value==="error"?(o(),c("div",ee,[f(s(P),{label:s(t)("supervision.actions.retry"),icon:"pi pi-refresh",onClick:k},null,8,["label"]),f(s(P),{label:s(t)("supervisionOverview.backToPark"),icon:"pi pi-arrow-left",text:"",severity:"secondary",onClick:r[0]||(r[0]=se=>s(g).push({name:"supervision"}))},null,8,["label"])])):u("",!0)])]))}}),te=j(ne,[["__scopeId","data-v-0785b556"]]),ae=B({__name:"SupervisionCollectView",setup(e){return(t,d)=>(o(),S(te))}});export{ae as default};
