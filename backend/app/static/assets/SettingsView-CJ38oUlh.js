import{B as P,aJ as $,D as _,p as w,c as y,a as e,z as p,K as S,C as T,d as X,u as B,t as i,b as l,g as r,w as v,s as O,q as g,h as b,i as j,j as u,r as U,_ as I}from"./index-CPsLg2Mn.js";import{d as C}from"./index-n174QdCD.js";import{s as x}from"./index-QKNq3rsY.js";var K=`
    .p-toggleswitch {
        display: inline-block;
        width: dt('toggleswitch.width');
        height: dt('toggleswitch.height');
    }

    .p-toggleswitch-input {
        cursor: pointer;
        appearance: none;
        position: absolute;
        top: 0;
        inset-inline-start: 0;
        width: 100%;
        height: 100%;
        padding: 0;
        margin: 0;
        opacity: 0;
        z-index: 1;
        outline: 0 none;
        border-radius: dt('toggleswitch.border.radius');
    }

    .p-toggleswitch-slider {
        cursor: pointer;
        width: 100%;
        height: 100%;
        border-width: dt('toggleswitch.border.width');
        border-style: solid;
        border-color: dt('toggleswitch.border.color');
        background: dt('toggleswitch.background');
        transition:
            background dt('toggleswitch.transition.duration'),
            color dt('toggleswitch.transition.duration'),
            border-color dt('toggleswitch.transition.duration'),
            outline-color dt('toggleswitch.transition.duration'),
            box-shadow dt('toggleswitch.transition.duration');
        border-radius: dt('toggleswitch.border.radius');
        outline-color: transparent;
        box-shadow: dt('toggleswitch.shadow');
    }

    .p-toggleswitch-handle {
        position: absolute;
        top: 50%;
        display: flex;
        justify-content: center;
        align-items: center;
        background: dt('toggleswitch.handle.background');
        color: dt('toggleswitch.handle.color');
        width: dt('toggleswitch.handle.size');
        height: dt('toggleswitch.handle.size');
        inset-inline-start: dt('toggleswitch.gap');
        margin-block-start: calc(-1 * calc(dt('toggleswitch.handle.size') / 2));
        border-radius: dt('toggleswitch.handle.border.radius');
        transition:
            background dt('toggleswitch.transition.duration'),
            color dt('toggleswitch.transition.duration'),
            inset-inline-start dt('toggleswitch.slide.duration'),
            box-shadow dt('toggleswitch.slide.duration');
    }

    .p-toggleswitch.p-toggleswitch-checked .p-toggleswitch-slider {
        background: dt('toggleswitch.checked.background');
        border-color: dt('toggleswitch.checked.border.color');
    }

    .p-toggleswitch.p-toggleswitch-checked .p-toggleswitch-handle {
        background: dt('toggleswitch.handle.checked.background');
        color: dt('toggleswitch.handle.checked.color');
        inset-inline-start: calc(dt('toggleswitch.width') - calc(dt('toggleswitch.handle.size') + dt('toggleswitch.gap')));
    }

    .p-toggleswitch:not(.p-disabled):has(.p-toggleswitch-input:hover) .p-toggleswitch-slider {
        background: dt('toggleswitch.hover.background');
        border-color: dt('toggleswitch.hover.border.color');
    }

    .p-toggleswitch:not(.p-disabled):has(.p-toggleswitch-input:hover) .p-toggleswitch-handle {
        background: dt('toggleswitch.handle.hover.background');
        color: dt('toggleswitch.handle.hover.color');
    }

    .p-toggleswitch:not(.p-disabled):has(.p-toggleswitch-input:hover).p-toggleswitch-checked .p-toggleswitch-slider {
        background: dt('toggleswitch.checked.hover.background');
        border-color: dt('toggleswitch.checked.hover.border.color');
    }

    .p-toggleswitch:not(.p-disabled):has(.p-toggleswitch-input:hover).p-toggleswitch-checked .p-toggleswitch-handle {
        background: dt('toggleswitch.handle.checked.hover.background');
        color: dt('toggleswitch.handle.checked.hover.color');
    }

    .p-toggleswitch:not(.p-disabled):has(.p-toggleswitch-input:focus-visible) .p-toggleswitch-slider {
        box-shadow: dt('toggleswitch.focus.ring.shadow');
        outline: dt('toggleswitch.focus.ring.width') dt('toggleswitch.focus.ring.style') dt('toggleswitch.focus.ring.color');
        outline-offset: dt('toggleswitch.focus.ring.offset');
    }

    .p-toggleswitch.p-invalid > .p-toggleswitch-slider {
        border-color: dt('toggleswitch.invalid.border.color');
    }

    .p-toggleswitch.p-disabled {
        opacity: 1;
    }

    .p-toggleswitch.p-disabled .p-toggleswitch-slider {
        background: dt('toggleswitch.disabled.background');
    }

    .p-toggleswitch.p-disabled .p-toggleswitch-handle {
        background: dt('toggleswitch.handle.disabled.background');
    }
`,R={root:{position:"relative"}},F={root:function(t){var a=t.instance,c=t.props;return["p-toggleswitch p-component",{"p-toggleswitch-checked":a.checked,"p-disabled":c.disabled,"p-invalid":a.$invalid}]},input:"p-toggleswitch-input",slider:"p-toggleswitch-slider",handle:"p-toggleswitch-handle"},H=P.extend({name:"toggleswitch",style:K,classes:F,inlineStyles:R}),N={name:"BaseToggleSwitch",extends:$,props:{trueValue:{type:null,default:!0},falseValue:{type:null,default:!1},readonly:{type:Boolean,default:!1},tabindex:{type:Number,default:null},inputId:{type:String,default:null},inputClass:{type:[String,Object],default:null},inputStyle:{type:Object,default:null},ariaLabelledby:{type:String,default:null},ariaLabel:{type:String,default:null}},style:H,provide:function(){return{$pcToggleSwitch:this,$parentInstance:this}}},V={name:"ToggleSwitch",extends:N,inheritAttrs:!1,emits:["change","focus","blur"],methods:{getPTOptions:function(t){var a=t==="root"?this.ptmi:this.ptm;return a(t,{context:{checked:this.checked,disabled:this.disabled}})},onChange:function(t){if(!this.disabled&&!this.readonly){var a=this.checked?this.falseValue:this.trueValue;this.writeValue(a,t),this.$emit("change",t)}},onFocus:function(t){this.$emit("focus",t)},onBlur:function(t){var a,c;this.$emit("blur",t),(a=(c=this.formField).onBlur)===null||a===void 0||a.call(c,t)}},computed:{checked:function(){return this.d_value===this.trueValue},dataP:function(){return _({checked:this.checked,disabled:this.disabled,invalid:this.$invalid})}}},L=["data-p-checked","data-p-disabled","data-p"],A=["id","checked","tabindex","disabled","readonly","aria-checked","aria-labelledby","aria-label","aria-invalid"],D=["data-p"],q=["data-p"];function E(n,t,a,c,h,o){return w(),y("div",p({class:n.cx("root"),style:n.sx("root")},o.getPTOptions("root"),{"data-p-checked":o.checked,"data-p-disabled":n.disabled,"data-p":o.dataP}),[e("input",p({id:n.inputId,type:"checkbox",role:"switch",class:[n.cx("input"),n.inputClass],style:n.inputStyle,checked:o.checked,tabindex:n.tabindex,disabled:n.disabled,readonly:n.readonly,"aria-checked":o.checked,"aria-labelledby":n.ariaLabelledby,"aria-label":n.ariaLabel,"aria-invalid":n.invalid||void 0,onFocus:t[0]||(t[0]=function(){return o.onFocus&&o.onFocus.apply(o,arguments)}),onBlur:t[1]||(t[1]=function(){return o.onBlur&&o.onBlur.apply(o,arguments)}),onChange:t[2]||(t[2]=function(){return o.onChange&&o.onChange.apply(o,arguments)})},o.getPTOptions("input")),null,16,A),e("div",p({class:n.cx("slider")},o.getPTOptions("slider"),{"data-p":o.dataP}),[e("div",p({class:n.cx("handle")},o.getPTOptions("handle"),{"data-p":o.dataP}),[S(n.$slots,"handle",{checked:o.checked})],16,q)],16,D)],16,L)}V.render=E;var Q={name:"InputSwitch",extends:V,mounted:function(){console.warn("Deprecated since v4. Use ToggleSwitch component instead.")}},J=`
    .p-textarea {
        font-family: inherit;
        font-feature-settings: inherit;
        font-size: 1rem;
        color: dt('textarea.color');
        background: dt('textarea.background');
        padding-block: dt('textarea.padding.y');
        padding-inline: dt('textarea.padding.x');
        border: 1px solid dt('textarea.border.color');
        transition:
            background dt('textarea.transition.duration'),
            color dt('textarea.transition.duration'),
            border-color dt('textarea.transition.duration'),
            outline-color dt('textarea.transition.duration'),
            box-shadow dt('textarea.transition.duration');
        appearance: none;
        border-radius: dt('textarea.border.radius');
        outline-color: transparent;
        box-shadow: dt('textarea.shadow');
    }

    .p-textarea:enabled:hover {
        border-color: dt('textarea.hover.border.color');
    }

    .p-textarea:enabled:focus {
        border-color: dt('textarea.focus.border.color');
        box-shadow: dt('textarea.focus.ring.shadow');
        outline: dt('textarea.focus.ring.width') dt('textarea.focus.ring.style') dt('textarea.focus.ring.color');
        outline-offset: dt('textarea.focus.ring.offset');
    }

    .p-textarea.p-invalid {
        border-color: dt('textarea.invalid.border.color');
    }

    .p-textarea.p-variant-filled {
        background: dt('textarea.filled.background');
    }

    .p-textarea.p-variant-filled:enabled:hover {
        background: dt('textarea.filled.hover.background');
    }

    .p-textarea.p-variant-filled:enabled:focus {
        background: dt('textarea.filled.focus.background');
    }

    .p-textarea:disabled {
        opacity: 1;
        background: dt('textarea.disabled.background');
        color: dt('textarea.disabled.color');
    }

    .p-textarea::placeholder {
        color: dt('textarea.placeholder.color');
    }

    .p-textarea.p-invalid::placeholder {
        color: dt('textarea.invalid.placeholder.color');
    }

    .p-textarea-fluid {
        width: 100%;
    }

    .p-textarea-resizable {
        overflow: hidden;
        resize: none;
    }

    .p-textarea-sm {
        font-size: dt('textarea.sm.font.size');
        padding-block: dt('textarea.sm.padding.y');
        padding-inline: dt('textarea.sm.padding.x');
    }

    .p-textarea-lg {
        font-size: dt('textarea.lg.font.size');
        padding-block: dt('textarea.lg.padding.y');
        padding-inline: dt('textarea.lg.padding.x');
    }
`,M={root:function(t){var a=t.instance,c=t.props;return["p-textarea p-component",{"p-filled":a.$filled,"p-textarea-resizable ":c.autoResize,"p-textarea-sm p-inputfield-sm":c.size==="small","p-textarea-lg p-inputfield-lg":c.size==="large","p-invalid":a.$invalid,"p-variant-filled":a.$variant==="filled","p-textarea-fluid":a.$fluid}]}},G=P.extend({name:"textarea",style:J,classes:M}),W={name:"BaseTextarea",extends:T,props:{autoResize:Boolean},style:G,provide:function(){return{$pcTextarea:this,$parentInstance:this}}};function m(n){"@babel/helpers - typeof";return m=typeof Symbol=="function"&&typeof Symbol.iterator=="symbol"?function(t){return typeof t}:function(t){return t&&typeof Symbol=="function"&&t.constructor===Symbol&&t!==Symbol.prototype?"symbol":typeof t},m(n)}function Y(n,t,a){return(t=Z(t))in n?Object.defineProperty(n,t,{value:a,enumerable:!0,configurable:!0,writable:!0}):n[t]=a,n}function Z(n){var t=ee(n,"string");return m(t)=="symbol"?t:t+""}function ee(n,t){if(m(n)!="object"||!n)return n;var a=n[Symbol.toPrimitive];if(a!==void 0){var c=a.call(n,t);if(m(c)!="object")return c;throw new TypeError("@@toPrimitive must return a primitive value.")}return(t==="string"?String:Number)(n)}var f={name:"Textarea",extends:W,inheritAttrs:!1,observer:null,mounted:function(){var t=this;this.autoResize&&(this.observer=new ResizeObserver(function(){requestAnimationFrame(function(){t.resize()})}),this.observer.observe(this.$el))},updated:function(){this.autoResize&&this.resize()},beforeUnmount:function(){this.observer&&this.observer.disconnect()},methods:{resize:function(){if(this.$el.offsetParent){var t=this.$el.style.height,a=parseInt(t)||0,c=this.$el.scrollHeight,h=!a||c>a,o=a&&c<a;o?(this.$el.style.height="auto",this.$el.style.height="".concat(this.$el.scrollHeight,"px")):h&&(this.$el.style.height="".concat(c,"px"))}},onInput:function(t){this.autoResize&&this.resize(),this.writeValue(t.target.value,t)}},computed:{attrs:function(){return p(this.ptmi("root",{context:{filled:this.$filled,disabled:this.disabled}}),this.formField)},dataP:function(){return _(Y({invalid:this.$invalid,fluid:this.$fluid,filled:this.$variant==="filled"},this.size,this.size))}}},te=["value","name","disabled","aria-invalid","data-p"];function se(n,t,a,c,h,o){return w(),y("textarea",p({class:n.cx("root"),value:n.d_value,name:n.name,disabled:n.disabled,"aria-invalid":n.invalid||void 0,"data-p":o.dataP,onInput:t[0]||(t[0]=function(){return o.onInput&&o.onInput.apply(o,arguments)})},o.attrs),null,16,te)}f.render=se;const le={class:"settings-page"},ie={class:"settings-container"},ne={class:"page-head"},ae={class:"page-head-left"},oe={class:"subtitle"},de={class:"settings-grid"},re={class:"main-col"},ce={class:"panel panel-anim",style:{"--d":"0ms"}},ge={class:"panel-head"},ue={class:"panel-head-left"},pe={class:"panel-body"},he={class:"info-box"},be={class:"toggle-row card-row"},me={class:"toggle-title"},ve={class:"muted"},fe={class:"form-grid"},we={class:"field"},ye={class:"field"},ke={class:"field"},xe={class:"field"},Pe={class:"field"},_e={class:"muted"},Ve={class:"form-grid"},ze={class:"field"},$e={class:"field"},Se={class:"muted"},Te={class:"field"},Xe={class:"muted"},Be={class:"subpanel"},Oe={class:"check-row"},je={for:"daily",class:"check-label"},Ue={class:"toggle-title"},Ie={class:"muted"},Ce={class:"test-row"},Ke={class:"toggle-title"},Re={class:"muted"},Fe={class:"field"},He={class:"muted"},Ne={class:"info-box subtle"},Le={class:"actions-row"},Ae={class:"side-col"},De={class:"panel panel-anim",style:{"--d":"60ms"}},qe={class:"panel-head"},Ee={class:"panel-head-left"},Qe={class:"panel-body"},Je={class:"kv-grid"},Me={class:"kv"},Ge={class:"status-pill ok"},We={class:"kv"},Ye={class:"kv"},Ze={class:"kv"},et={class:"kv"},tt={class:"kv"},st={class:"field mt"},lt={class:"panel panel-anim",style:{"--d":"120ms"}},it={class:"panel-head"},nt={class:"panel-head-left"},at={class:"panel-body"},ot={class:"health-status"},dt={class:"health-title"},rt={class:"muted"},ct={class:"health-metrics"},gt={class:"metric"},ut={class:"metric-label"},pt={class:"metric"},ht={class:"metric-label"},bt={class:"metric"},mt={class:"metric-label"},vt={class:"ok"},ft={class:"metric"},wt={class:"metric-label"},yt={class:"ok"},kt={class:"metric"},xt={class:"metric-label"},Pt={class:"ok"},_t={class:"muted tiny"},Vt={class:"metric"},zt={class:"metric-label"},$t={class:"ok"},St={class:"footer-row"},Tt={class:"muted"},Xt={class:"panel panel-anim",style:{"--d":"180ms"}},Bt={class:"panel-head"},Ot={class:"panel-head-left"},jt={class:"panel-body"},Ut={class:"empty-journal"},It={class:"footer-row"},Ct={class:"muted"},Kt={class:"row-actions"},Rt=X({__name:"SettingsView",setup(n){const{t}=B(),a=U({enabled:!1,host:"",port:"587",user:"",password:"",tls:"auto",sender:"",emailLang:"fr",recipients:"",dailyReport:!1,testTo:"",licenseKey:""}),c=[{value:"auto",labelKey:"settingsPage.mail.tlsAuto"},{value:"required",labelKey:"settingsPage.mail.tlsRequired"},{value:"off",labelKey:"settingsPage.mail.tlsOff"}],h=[{value:"fr",label:"Français"},{value:"en",label:"English"}];return(o,s)=>(w(),y("section",le,[e("div",ie,[e("header",ne,[e("div",ae,[s[12]||(s[12]=e("div",{class:"page-icon"},[e("i",{class:"pi pi-cog"})],-1)),e("div",null,[e("h1",null,i(l(t)("settingsPage.title")),1),e("p",oe,i(l(t)("settingsPage.subtitle")),1)])])]),r(l(O),{severity:"warn",closable:!1,class:"mvp-note"},{icon:v(()=>[...s[13]||(s[13]=[e("i",{class:"pi pi-exclamation-triangle"},null,-1)])]),default:v(()=>[g(" "+i(l(t)("settingsPage.mail.mvpNote")),1)]),_:1}),e("div",de,[e("div",re,[e("section",ce,[e("div",ge,[e("div",ue,[s[14]||(s[14]=e("div",{class:"panel-icon mail"},[e("i",{class:"pi pi-envelope"})],-1)),e("div",null,[e("h2",null,i(l(t)("settingsPage.mail.title")),1),e("p",null,i(l(t)("settingsPage.mail.desc")),1)])])]),e("div",pe,[e("div",he,[s[15]||(s[15]=e("i",{class:"pi pi-info-circle"},null,-1)),e("span",null,i(l(t)("settingsPage.mail.configNote")),1)]),e("label",be,[r(l(Q),{modelValue:a.enabled,"onUpdate:modelValue":s[0]||(s[0]=d=>a.enabled=d)},null,8,["modelValue"]),e("div",null,[e("div",me,i(l(t)("settingsPage.mail.enable")),1),e("div",ve,i(l(t)("settingsPage.mail.enableDesc")),1)])]),e("div",fe,[e("label",we,[e("span",null,[s[16]||(s[16]=e("i",{class:"pi pi-server field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.server")),1)]),r(l(b),{modelValue:a.host,"onUpdate:modelValue":s[1]||(s[1]=d=>a.host=d),class:"w-full",placeholder:"smtp.example.com"},null,8,["modelValue"])]),e("label",ye,[e("span",null,[s[17]||(s[17]=e("i",{class:"pi pi-hashtag field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.port")),1)]),r(l(b),{modelValue:a.port,"onUpdate:modelValue":s[2]||(s[2]=d=>a.port=d),class:"w-full"},null,8,["modelValue"])]),e("label",ke,[e("span",null,[s[18]||(s[18]=e("i",{class:"pi pi-user field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.user")),1)]),r(l(b),{modelValue:a.user,"onUpdate:modelValue":s[3]||(s[3]=d=>a.user=d),class:"w-full"},null,8,["modelValue"])]),e("label",xe,[e("span",null,[s[19]||(s[19]=e("i",{class:"pi pi-lock field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.password")),1)]),r(l(j),{modelValue:a.password,"onUpdate:modelValue":s[4]||(s[4]=d=>a.password=d),class:"w-full",inputClass:"w-full",feedback:!1,toggleMask:""},null,8,["modelValue"])])]),e("label",Pe,[e("span",null,[s[20]||(s[20]=e("i",{class:"pi pi-shield field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.tls")),1)]),r(l(x),{modelValue:a.tls,"onUpdate:modelValue":s[5]||(s[5]=d=>a.tls=d),options:c,optionValue:"value",class:"w-full"},{value:v(({value:d})=>{var k;return[g(i(l(t)(((k=c.find(z=>z.value===d))==null?void 0:k.labelKey)||c[0].labelKey)),1)]}),option:v(({option:d})=>[g(i(l(t)(d.labelKey)),1)]),_:1},8,["modelValue"]),e("small",_e,i(l(t)("settingsPage.mail.tlsHint")),1)]),e("div",Ve,[e("label",ze,[e("span",null,[s[21]||(s[21]=e("i",{class:"pi pi-at field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.sender")),1)]),r(l(b),{modelValue:a.sender,"onUpdate:modelValue":s[6]||(s[6]=d=>a.sender=d),class:"w-full",placeholder:"oradbmon@example.com"},null,8,["modelValue"])]),e("label",$e,[e("span",null,[s[22]||(s[22]=e("i",{class:"pi pi-language field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.lang")),1)]),r(l(x),{modelValue:a.emailLang,"onUpdate:modelValue":s[7]||(s[7]=d=>a.emailLang=d),options:h,optionLabel:"label",optionValue:"value",class:"w-full"},null,8,["modelValue"]),e("small",Se,i(l(t)("settingsPage.mail.langHint")),1)])]),e("label",Te,[e("span",null,[s[23]||(s[23]=e("i",{class:"pi pi-users field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.recipients")),1)]),r(l(f),{modelValue:a.recipients,"onUpdate:modelValue":s[8]||(s[8]=d=>a.recipients=d),rows:"2",class:"w-full",autoResize:"",placeholder:"dba@example.com, ops@example.com"},null,8,["modelValue"]),e("small",Xe,i(l(t)("settingsPage.mail.recipientsHint")),1)]),e("div",Be,[e("label",Oe,[r(l(C),{modelValue:a.dailyReport,"onUpdate:modelValue":s[9]||(s[9]=d=>a.dailyReport=d),binary:!0,inputId:"daily"},null,8,["modelValue"]),e("label",je,[e("div",Ue,[s[24]||(s[24]=e("i",{class:"pi pi-calendar field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.daily")),1)]),e("div",Ie,i(l(t)("settingsPage.mail.dailyDesc")),1)])]),e("div",Ce,[e("div",null,[e("div",Ke,i(l(t)("settingsPage.mail.sendNow")),1),e("div",Re,i(l(t)("settingsPage.mail.sendNowDesc")),1)]),r(l(u),{icon:"pi pi-send",label:l(t)("settingsPage.mail.sendNow"),outlined:"",size:"small",disabled:""},null,8,["label"])]),e("label",Fe,[e("span",null,[s[25]||(s[25]=e("i",{class:"pi pi-envelope field-icon"},null,-1)),g(i(l(t)("settingsPage.mail.testTo")),1)]),r(l(b),{modelValue:a.testTo,"onUpdate:modelValue":s[10]||(s[10]=d=>a.testTo=d),class:"w-full",placeholder:"test@example.com"},null,8,["modelValue"]),e("small",He,i(l(t)("settingsPage.mail.testToHint")),1)])]),e("div",Ne,[s[26]||(s[26]=e("i",{class:"pi pi-info-circle"},null,-1)),e("span",null,i(l(t)("settingsPage.mail.testButtonsHint")),1)]),e("div",Le,[r(l(u),{icon:"pi pi-link",label:l(t)("settingsPage.mail.check"),outlined:"",size:"small",disabled:""},null,8,["label"]),r(l(u),{icon:"pi pi-send",label:l(t)("settingsPage.mail.test"),outlined:"",size:"small",disabled:""},null,8,["label"]),s[27]||(s[27]=e("div",{class:"spacer"},null,-1)),r(l(u),{label:l(t)("settingsPage.mail.cancel"),text:"",severity:"secondary",size:"small",disabled:""},null,8,["label"]),r(l(u),{icon:"pi pi-save",label:l(t)("settingsPage.mail.save"),class:"btn-save",size:"small",disabled:""},null,8,["label"])])])])]),e("div",Ae,[e("section",De,[e("div",qe,[e("div",Ee,[s[28]||(s[28]=e("div",{class:"panel-icon license"},[e("i",{class:"pi pi-id-card"})],-1)),e("div",null,[e("h2",null,i(l(t)("settingsPage.license.title")),1),e("p",null,i(l(t)("settingsPage.license.desc")),1)])])]),e("div",Qe,[e("div",Je,[e("div",Me,[e("span",null,i(l(t)("settingsPage.license.status")),1),e("strong",Ge,[s[29]||(s[29]=e("i",{class:"pi pi-check-circle"},null,-1)),g(i(l(t)("settingsPage.license.valid")),1)])]),e("div",We,[e("span",null,i(l(t)("settingsPage.license.edition")),1),e("strong",null,i(l(t)("settingsPage.license.evaluation")),1)]),e("div",Ye,[e("span",null,i(l(t)("settingsPage.license.customer")),1),s[30]||(s[30]=e("strong",null,"idcorp",-1))]),e("div",Ze,[e("span",null,i(l(t)("settingsPage.license.expiry")),1),s[31]||(s[31]=e("strong",null,"02/12/2026 — 23 jours restants",-1))]),e("div",et,[e("span",null,i(l(t)("settingsPage.license.instances")),1),s[32]||(s[32]=e("strong",null,"5",-1))]),e("div",tt,[e("span",null,i(l(t)("settingsPage.license.features")),1),s[33]||(s[33]=e("strong",{class:"features-val"},"alerting, multibase",-1))])]),e("label",st,[e("span",null,[s[34]||(s[34]=e("i",{class:"pi pi-key field-icon"},null,-1)),g(i(l(t)("settingsPage.license.pasteKey")),1)]),r(l(f),{modelValue:a.licenseKey,"onUpdate:modelValue":s[11]||(s[11]=d=>a.licenseKey=d),rows:"3",class:"w-full",autoResize:"",placeholder:"XXXXX-XXXXX-XXXXX-XXXXX"},null,8,["modelValue"])]),r(l(u),{icon:"pi pi-check",label:l(t)("settingsPage.license.activate"),class:"btn-save w-full mt",size:"small",disabled:""},null,8,["label"])])]),e("section",lt,[e("div",it,[e("div",nt,[s[35]||(s[35]=e("div",{class:"panel-icon health"},[e("i",{class:"pi pi-heart"})],-1)),e("div",null,[e("h2",null,i(l(t)("settingsPage.health.title")),1),e("p",null,i(l(t)("settingsPage.health.desc")),1)])])]),e("div",at,[e("div",ot,[s[36]||(s[36]=e("span",{class:"pulse-dot","aria-hidden":"true"},null,-1)),e("div",null,[e("div",dt,i(l(t)("settingsPage.health.operational")),1),e("div",rt,i(l(t)("settingsPage.health.status"))+": "+i(l(t)("settingsPage.health.operational")),1)])]),e("div",ct,[e("div",gt,[s[38]||(s[38]=e("div",{class:"metric-icon"},[e("i",{class:"pi pi-tag"})],-1)),e("div",null,[e("span",ut,i(l(t)("settingsPage.health.version")),1),s[37]||(s[37]=e("strong",null,"1.0.3",-1))])]),e("div",pt,[s[40]||(s[40]=e("div",{class:"metric-icon"},[e("i",{class:"pi pi-clock"})],-1)),e("div",null,[e("span",ht,i(l(t)("settingsPage.health.uptime")),1),s[39]||(s[39]=e("strong",null,"3 h 47 min",-1))])]),e("div",bt,[s[41]||(s[41]=e("div",{class:"metric-icon ok"},[e("i",{class:"pi pi-database"})],-1)),e("div",null,[e("span",mt,i(l(t)("settingsPage.health.database")),1),e("strong",vt,i(l(t)("settingsPage.health.dbOk")),1)])]),e("div",ft,[s[42]||(s[42]=e("div",{class:"metric-icon ok"},[e("i",{class:"pi pi-sync"})],-1)),e("div",null,[e("span",wt,i(l(t)("settingsPage.health.migrations")),1),e("strong",yt,i(l(t)("settingsPage.health.migrationsOk")),1)])]),e("div",kt,[s[43]||(s[43]=e("div",{class:"metric-icon ok"},[e("i",{class:"pi pi-bolt"})],-1)),e("div",null,[e("span",xt,i(l(t)("settingsPage.health.collector")),1),e("strong",Pt,i(l(t)("settingsPage.health.collectorActive")),1),e("div",_t,i(l(t)("settingsPage.health.collectorHeartbeat")),1)])]),e("div",Vt,[s[44]||(s[44]=e("div",{class:"metric-icon ok"},[e("i",{class:"pi pi-inbox"})],-1)),e("div",null,[e("span",zt,i(l(t)("settingsPage.health.mailQueue")),1),e("strong",$t,i(l(t)("settingsPage.health.mailQueueOk")),1)])])]),e("div",St,[e("span",Tt,[s[45]||(s[45]=e("i",{class:"pi pi-clock footer-icon"},null,-1)),g(i(l(t)("settingsPage.health.lastCheck")),1)]),r(l(u),{icon:"pi pi-refresh",text:"",rounded:"",size:"small",disabled:"","aria-label":"refresh"})])])]),e("section",Xt,[e("div",Bt,[e("div",Ot,[s[46]||(s[46]=e("div",{class:"panel-icon journal"},[e("i",{class:"pi pi-list"})],-1)),e("div",null,[e("h2",null,i(l(t)("settingsPage.journal.title")),1),e("p",null,i(l(t)("settingsPage.journal.desc")),1)])])]),e("div",jt,[e("div",Ut,[s[47]||(s[47]=e("div",{class:"empty-icon"},[e("i",{class:"pi pi-inbox"})],-1)),e("span",null,i(l(t)("settingsPage.journal.empty")),1)]),e("div",It,[e("span",Ct,[s[48]||(s[48]=e("i",{class:"pi pi-clock footer-icon"},null,-1)),g(i(l(t)("settingsPage.journal.lastCheck")),1)]),e("div",Kt,[r(l(u),{label:l(t)("settingsPage.journal.viewAll"),text:"",size:"small",disabled:""},null,8,["label"]),r(l(u),{icon:"pi pi-refresh",text:"",rounded:"",size:"small",disabled:"","aria-label":"refresh"})])])])])])])])]))}}),Lt=I(Rt,[["__scopeId","data-v-2abee430"]]);export{Lt as default};
