(function packageForms(){
  'use strict';
  const app = () => globalThis.App;
  const clone = value => JSON.parse(JSON.stringify(value));
  const defaults = () => globalThis.COC_DEFAULT.settings;
  const html = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[ch]);
  const icon = (key, size = 18) => app().icon(key, size);
  const uid = prefix => `${prefix}-${globalThis.crypto?.randomUUID?.() || (Date.now().toString(36) + Math.random().toString(36).slice(2))}`;
  const categoryColors = COCEngine.categoryColors;
  const categories = Object.keys(categoryColors);
  const runes = {goldRune:'金币符石', elixirRune:'圣水符石', darkElixirRune:'黑油符石'};
  const watchNames = {timeWatch:'时光怀表', heroWatch:'英雄怀表'};
  const potions = {builderPotion:'普通工人药水',strongBuilderPotion:'强力工人药水',resourcePotion:'资源药水'};
  const books = {unknownBook:'类型待确认',heroBook:'英雄之书',buildingBook:'建筑之书',fightingBook:'战斗之书',spellBook:'法术之书',universalBook:'万能之书'};
  const bookTargets = {'':'用途待确认',normal:'普通升级',hero:'英雄 / 战宠升级'};
  const find = (node, selector) => node.querySelector(selector);
  const all = (node, selector) => Array.from(node.querySelectorAll(selector));
  const numbered = node => node.value === '' ? 0 : node.valueAsNumber;
  function durationText(minutes) {
    if (minutes == null) return '';
    const days = Math.floor(minutes / 1440), hours = Math.floor(minutes % 1440 / 60), rest = minutes % 60;
    return [days && days + '天', hours && hours + '小时', rest && rest + '分钟'].filter(Boolean).join('') || '0分钟';
  }
  function durationInputs(group, title, minutes, optional = false) {
    const values = minutes == null || minutes === 0 && !optional ? ['','',''] : [Math.floor(minutes / 1440), Math.floor(minutes % 1440 / 60), minutes % 60];
    return `<div class="cf-duration" data-duration="${group}"><span>${html(title)}</span><div class="cf-time-grid">${['天','小时','分钟'].map((unit,i) =>
      `<label><input type="number" min="0" ${i===1?'max="23"':i===2?'max="59"':''} step="1" inputmode="numeric" aria-label="${html(title + unit)}" placeholder="${optional?'—':'0'}" value="${values[i]}"><small>${unit}</small></label>`).join('')}</div></div>`;
  }
  function durationValue(node, group, optional = false){
    const inputs = all(node, `[data-duration="${group}"] input`);
    if (optional && inputs.every(input=>input.value==='')) return null;
    return inputs.reduce((n, input, i)=>n + numbered(input) * [1440,60,1][i],0);
  }
  function stepper(key, label, value, iconKey) {
    return `<div class="cf-stepper"><span>${icon(iconKey || key)}${html(label)}</span><div><button type="button" data-step="-1" aria-label="减少${html(label)}">−</button><input data-count="${html(key)}" aria-label="${html(label)}数量" type="number" min="0" step="1" inputmode="numeric" placeholder="0" value="${html(value ?? 0)}"><button type="button" data-step="1" aria-label="增加${html(label)}">+</button></div></div>`;
  }
  function selectOptions(dictionary, selected) {
    return Object.entries(dictionary).map(([value,label])=>`<option value="${html(value)}" ${value===selected?'selected':''}>${html(label)}</option>`).join('');
  }
  function suggestedBookMinutes(type, target = '') {
    if (type === 'heroBook') return COCEngine.DEFAULT_HERO_BOOK_MINUTES;
    if (['buildingBook', 'fightingBook', 'spellBook'].includes(type)) return COCEngine.DEFAULT_NORMAL_BOOK_MINUTES;
    if (type === 'universalBook') {
      if (target === 'hero') return COCEngine.DEFAULT_HERO_BOOK_MINUTES;
      if (target === 'normal') return COCEngine.DEFAULT_NORMAL_BOOK_MINUTES;
    }
    return null;
  }
  function villageEstimate(bookType) {
    const minutes = globalThis.COCVillage?.getBookAdvice?.()?.[bookType];
    return Number.isSafeInteger(minutes) && minutes > 0 ? minutes : null;
  }
  function villageLabel(minutes) {
    return '采用村庄建议 · ' + durationText(minutes) + '/本';
  }
  function villageButton(type) {
    const minutes = villageEstimate(type);
    return minutes === null ? '' : '<button class="cf-use-village" type="button" data-action="use-village">' + villageLabel(minutes) + '</button>';
  }
  window.addEventListener('coc:gold-pass-change', () => {
    // The village report is refreshed in the same event, including when its page is hidden.
    queueMicrotask(() => {
      for (const slot of document.querySelectorAll('dialog[open] [data-village-advice]')) {
        const type = slot.closest('[data-extra]').querySelector('[data-field="book-type"]').value;
        const minutes = villageEstimate(type);
        if (minutes === null) slot.replaceChildren();
        else if (slot.firstElementChild) slot.firstElementChild.textContent = villageLabel(minutes);
        else slot.innerHTML = villageButton(type);
      }
    });
  });

  function extraHTML(item, index, suggested = false) {
    const isBook = Object.hasOwn(books,item.type);
    const isSkin = item.type === 'skin';
    return `<div class="cf-extra" data-index="${index}" ${suggested ? 'data-suggested-duration' : ''} data-extra="${isBook?'book':isSkin?'skin':'other'}">
      <div class="cf-linehead"><b>${isBook?'魔法书':isSkin?'皮肤':'其他道具'}</b><button class="cf-text" type="button" data-action="remove-extra">移除</button></div>
      <div class="cf-grid">${isBook?`<label>书的类型<select data-field="book-type">${selectOptions(books,item.type)}</select></label>`:
        `<label>${isSkin?'皮肤名称':'道具名称'}<input data-field="item-name" value="${html(item.name || '')}" placeholder="${isSkin?'皮肤':'未知道具'}"></label>`}
        <label>数量<input type="number" data-field="quantity" step="1" min="0" required value="${html(item.quantity ?? 1)}"></label></div>
      ${isBook?`<label class="cf-target" ${item.type==='universalBook'?'':'hidden'}>实际用途<select data-field="target">${selectOptions(bookTargets,item.target || '')}</select></label>
          ${durationInputs('saved','每本实际节省时间',item.savedMinutesPerBook,true)}
          <div data-village-advice>${villageButton(item.type)}</div><small>默认普通书按 12 天、英雄书按 6天9小时估算，也可按令牌减免后实际剩余时间修改；留空即待估价。</small>`:isSkin?`<small>每件按 ${COCEngine.SKIN_COUPONS} 点券计入综合分。</small>`:'<small>保留道具数量，不参与评分。</small>'}
    </div>`;
  }
  function labelFor(items) {
    const parts = items.map(it=>{
      if (Object.hasOwn(watchNames,it.type)) return durationText(it.minutes) + watchNames[it.type];
      if (it.type==='skin') return (it.name || '皮肤') + (it.quantity>1?' ×'+it.quantity:'');
      if (Object.hasOwn(potions,it.type)) return it.type==='resourcePotion'?'':it.quantity + '瓶' + potions[it.type];
      if (it.type==='universalBook' && it.target) return it.quantity + '本万能之书' + (it.target==='hero'?'（英雄）':'（普通）');
      if (Object.hasOwn(books,it.type)) return it.quantity + '本' + (it.type==='unknownBook'?'魔法书（类型待确认）':books[it.type]);
      return '';
    }).filter(Boolean);
    return parts.join('＋') || '附赠道具';
  }
  function watchPair(options) {
    if (options.length!==2) return false;
    const rest = o=>JSON.stringify(o.items.filter(it=>!Object.hasOwn(watchNames,it.type)));
    return options[0].id!==options[1].id && !options[0].items.some(it=>it.type==='heroWatch') && !options[1].items.some(it=>it.type==='timeWatch') &&
      (options[0].items.some(it=>it.type==='timeWatch') || options[0].id==='time') &&
      (options[1].items.some(it=>it.type==='heroWatch') || options[1].id==='hero') &&
      rest(options[0])===rest(options[1]);
  }
  function getSetting(obj,path){ return path.split('.').reduce((o,k)=>o[k],obj); }
  function setSetting(obj,path,value) {
    const keys=path.split('.'), parent=keys.slice(0,-1).reduce((o,k)=>o[k],obj);
    parent[keys[keys.length-1]]=value;
  }
  const primaryFields = [
    ['normalWatchYuanPerDay','时光怀表','元/天','timeWatch',0.01,3,0.01],
    ['heroWatchYuanPerDay','英雄怀表','元/天','heroWatch',0,5,0.01],
    ['goldRuneYuan','金币符石','元/个','goldRune',0,10,0.1],
    ['elixirRuneYuan','圣水符石','元/个','elixirRune',0,10,0.1],
    ['darkElixirRuneYuan','黑油符石','元/个','darkElixirRune',0,10,0.1]
  ];
  const potionFields = [
    ['activeBuilders','工作工人','名','builderPotion',0,7,1],
    ['builderPotion.speedMultiplier','普通药水倍速','倍','builderPotion',1,30,0.1],
    ['builderPotion.durationMinutes','普通药水持续','分钟','builderPotion',0,240,1],
    ['strongBuilderPotion.speedMultiplier','强力药水倍速','倍','strongBuilderPotion',1,50,0.1],
    ['strongBuilderPotion.durationMinutes','强力药水持续','分钟','strongBuilderPotion',0,240,1],
    ['couponsPerYuan','每元兑换点券','点券','ticket',0.01,100,0.01]
  ];
  const advancedFields=[
    ['speedBenchmark.priceYuan','基准实付','元',null,0.01,20,0.01],
    ['speedBenchmark.normalWatchMinutes','时光怀表时长','分钟',null,1,8640,1],
    ['speedBenchmark.heroWatchMinutes','英雄怀表时长','分钟',null,0,4320,1],
    ['combinedBenchmark.priceCoupons','基准点券','点券',null,0.01,1500,0.01],
    ['combinedBenchmark.normalWatchMinutes','时光怀表时长','分钟',null,0,172800,1],
    ['combinedBenchmark.goldRune','金币符石','个',null,0,20,1],
    ['combinedBenchmark.elixirRune','圣水符石','个',null,0,20,1],
    ['combinedBenchmark.darkElixirRune','黑油符石','个',null,0,20,1]
  ];
  function settingsRow(field,s) {
    const [path,title,unit,iconKey,min,rangeMax,step] = field, value=getSetting(s,path);
    const int = step===1;
    return `<div class="cf-setting" data-setting="${path}">
      <span class="cf-setting-label">${iconKey?icon(iconKey):''}${title}</span>
      ${iconKey?`<input type="range" data-role="slider" aria-label="调节${title}" min="${min}" max="${Math.max(rangeMax,value)}" step="${step}" value="${value}">`:'<span></span>'}
      <label><input type="number" aria-label="${title}（${unit}）" min="${min}" ${path==='activeBuilders'?'max="7"':''} step="${int?'1':'any'}" value="${value}" required data-role="number"><small>${unit}</small></label>
      <button type="button" class="cf-single-reset" aria-label="恢复${title}默认值" title="恢复此项默认值">↺</button></div>`;
  }
  function sameRunes(s,preset) {
    return Object.keys(runes).every(k=>s[k+'Yuan']===preset[k+'Yuan']);
  }
  function presetSettings(key) {
    const result=clone(defaults());
    if (key==='speed') Object.keys(runes).forEach(k=>{result[k+'Yuan']=0;});
    if (key==='dark') result.darkElixirRuneYuan *= 2;
    return result;
  }
  function syncSettings(root,editingInput=null) {
    const s=app().state.settings;
    for (const row of all(root,'[data-setting]')){
      const path=row.dataset.setting, value=getSetting(s,path);
      const number=find(row,'[data-role=number]'),slider=find(row,'[data-role=slider]');
      if (number!==editingInput && !number.matches(':focus:invalid')) number.value=value;
      if (slider) {
        const base = [...primaryFields,...potionFields].find(f=>f[0]===path)[5];
        slider.max=Math.max(base,value);
        if (slider!==editingInput) slider.value=value;
        const fraction=(slider.valueAsNumber-slider.min)/(slider.max-slider.min);
        slider.style.setProperty('--filled', (100*fraction)+'%');
      }
      row.classList.toggle('cf-changed',value!==getSetting(defaults(),path));
      find(row,'button').disabled=value===getSetting(defaults(),path);
    }
    for(const button of all(root,'[data-preset]')) button.setAttribute('aria-pressed',sameRunes(s,presetSettings(button.dataset.preset)));
    find(root,'[data-cf-warning]').hidden = globalThis.COCEngine.getBenchmark(s).heroEquivalent;
    find(root,'[data-cf-potions]').textContent = Object.entries(potions).filter(([key])=>key!=='resourcePotion').map(([key])=>{
      const value=globalThis.COCEngine.getPotion(s,key).value;
      return `${key==='builderPotion'?'普通':'强力'}药水每瓶折合 ${Number(value.toFixed(4))} 元`;
    }).join(' · ');
  }
  function renderSettings(container) {
    if (find(container,'.cf-settings')) {syncSettings(container,document.activeElement);return;}
    const s=app().state.settings;
    container.innerHTML=`<div class="cf-settings"><h3>个人道具估值</h3><p class="cf-note">用于衡量个人发育收益，数值非官方售价。</p>
      <div class="cf-presets">${[['standard','标准默认'],['speed','满防重加速'],['dark','速本缺黑油']].map(([key,title])=>`<button type="button" data-preset="${key}">${title}</button>`).join('')}</div>
      <p class="cf-note cf-small">场景预设只调整三类符石估值。</p>
      <div class="cf-settings-list">${primaryFields.map(f=>settingsRow(f,s)).join('')}</div>
      <div data-cf-warning class="cf-warning" hidden>时光与英雄怀表基准已不等价，纯加速分以时光怀表为准。</div>
      <details class="cf-fold"><summary>工人药水与点券换算</summary><div>${potionFields.map(f=>settingsRow(f,s)).join('')}<p class="cf-note cf-small">临时建筑工人月卡已下架。仅在已购月卡有效期内计入第 7 名工人。</p><p class="cf-note" data-cf-potions></p></div></details>
      <details class="cf-fold"><summary>高级 · 修改 100 分基准</summary><div><h4>纯加速评分基准</h4>${advancedFields.slice(0,3).map(f=>settingsRow(f,s)).join('')}<h4>综合评分虚拟礼包</h4>${advancedFields.slice(3).map(f=>settingsRow(f,s)).join('')}</div></details>
      <p class="cf-error" data-cf-error aria-live="polite" hidden></p>
      <div class="cf-resetbar"><button type="button" data-restore>恢复全部默认估值</button><button type="button" data-cancel-restore hidden>取消</button></div></div>`;
    const root = find(container,'.cf-settings');
    const error=find(root,'[data-cf-error]');
    error.id='cf-setting-error';
    function clearIssue() {
      for (const el of all(root,'[aria-invalid="true"]')) {
        el.removeAttribute('aria-invalid');
        el.removeAttribute('aria-describedby');
      }
      error.hidden=true;
      error.textContent='';
    }
    function showIssue(input,text) {
      clearIssue();
      if (input) {
        input.closest('[data-setting]').append(error);
        input.setAttribute('aria-invalid','true');
        input.setAttribute('aria-describedby',error.id);
      } else find(root,'.cf-resetbar').before(error);
      error.textContent=text;
      error.hidden=false;
    }
    function persist(s,editingInput) {
      try {
        globalThis.COCEngine.validateSettings(s);
        if(app().saveSettings(s)===false) throw new Error('估值未能保存。');
        clearIssue();
        syncSettings(root,editingInput);
      } catch(e) {
        if (editingInput?.type==='range') syncSettings(root);
        showIssue(editingInput,e.message);
      }
    }
    root.addEventListener('input',event=>{
      const input=event.target.closest('[data-role]'); if (!input) return;
      if (!input.validity.valid || !Number.isFinite(input.valueAsNumber)) {
        const limit = input.max ? input.min+' 至 '+input.max : '不小于 '+input.min;
        showIssue(input, '请输入'+limit+' 的'+(input.step==='1'?'整数':'数值')+'。沿用上次估值。');
        return;
      }
      const next=clone(app().state.settings);
      setSetting(next,input.closest('[data-setting]').dataset.setting,input.valueAsNumber);
      persist(next,input);
    });
    root.addEventListener('focusout',event=>{
      const input=event.target.closest('[data-role][aria-invalid="true"]');
      if (!input) return;
      input.value=getSetting(app().state.settings,input.closest('[data-setting]').dataset.setting);
      clearIssue();
    });
    let timer;
    const restore=find(root,'[data-restore]'), cancel=find(root,'[data-cancel-restore]');
    function resetButton(){clearTimeout(timer);restore.textContent='恢复全部默认估值';restore.classList.remove('cf-confirm');cancel.hidden=true;}
    root.addEventListener('click',event=>{
      const btn=event.target.closest('button'); if (!btn) return;
      if(btn===restore) {
        if(cancel.hidden){cancel.hidden=false;restore.classList.add('cf-confirm');restore.textContent='确认恢复默认估值？';timer=setTimeout(resetButton,5500);}
        else {persist(clone(defaults()));resetButton();}
        return;
      }
      if(btn===cancel){resetButton();return;}
      if(btn.dataset.preset) {
        const next=clone(app().state.settings), preset=presetSettings(btn.dataset.preset);
        Object.keys(runes).forEach(k=>{next[k+'Yuan']=preset[k+'Yuan'];});
        persist(next);return;
      }
      if(btn.matches('.cf-single-reset')){
        const next=clone(app().state.settings), path=btn.closest('[data-setting]').dataset.setting;
        setSetting(next,path,getSetting(defaults(),path));persist(next);
      }
    });
    syncSettings(root);
  }
  function openEditor(existing, trial = false) {
  const previous=document.getElementById('package-editor');
  if(previous?.open) return;
  previous?.remove();
  const opener=document.activeElement;
  let draft=existing?clone(existing):{
    id:uid('package'),category:categories[0],name:categories[0],priceCoupons:null,
    sharedItems:{goldRune:0,elixirRune:0,darkElixirRune:0},options:[{id:'fixed',label:'',items:[]}],source:'手动录入'
  };
  let pair=watchPair(draft.options);
  const suggestedBooks = new WeakSet();
  for (const option of draft.options) {
    for (const item of option.items) {
      if (item.savedMinutesPerBook != null &&
          item.savedMinutesPerBook === suggestedBookMinutes(item.type, item.target)) suggestedBooks.add(item);
    }
  }
  const dialog=document.createElement('dialog');
  dialog.id='package-editor';
  dialog.className='cf-editor';
  dialog.setAttribute('aria-labelledby','cf-editor-heading');
  const title=trial?'礼包临时试算':existing?'编辑礼包':'新增礼包';
  dialog.innerHTML=`<form class="cf-form" novalidate>
    <header class="cf-editor-head"><h2 id="cf-editor-heading">${title}</h2><button type="button" class="cf-close" data-action="close" aria-label="关闭礼包编辑"><svg viewBox="0 0 16 16" width="15" height="15" fill="none" aria-hidden="true"><path d="M4 4 12 12M12 4 4 12" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/></svg></button></header>
    <div class="cf-preview"><div><small>综合预估</small><strong data-preview="combinedScore">—</strong></div><div><small>纯加速预估</small><strong data-preview="speedScore">—</strong></div><div><small>${trial?(app().mode==='speedScore'?'纯加速排名':'综合排名'):'预计最佳排名'}</small><strong data-preview="rank">—</strong></div></div>
    <div class="cf-editor-scroll"><section class="cf-section"><h3>${trial?'试算价格':'基础信息'}</h3><div data-identity>
      <label>礼包名称<input data-pkg="name" autocomplete="off" required value="${html(draft.name ?? draft.category)}"></label>
      <fieldset class="cf-category"><legend>所属类别</legend>${categories.map(cat=>`<label><input type="radio" name="cf-cat" value="${cat}" ${cat===draft.category?'checked':''}><span style="--dot:${categoryColors[cat]}">${cat.replace('礼包','')}</span></label>`).join('')}</fieldset>
      </div><div class="cf-grid" data-price><label>点券价格<input type="number" data-pkg="priceCoupons" min="0" step="any" required inputmode="decimal" placeholder="输入点券数" value="${html(draft.priceCoupons)}"></label>
      <label>实付人民币（元）<input type="number" min="0" step="any" data-pkg="priceYuanOverride" inputmode="decimal" value="${html(draft.priceYuanOverride)}"></label></div>
      <small>实付金额留空时，按当前点券比例换算。</small></section>
      <section class="cf-section"><h3>通用附赠符石</h3><div class="cf-steppers cf-steppers-3">${Object.entries(runes).map(([key,name])=>stepper(key,name,draft.sharedItems[key])).join('')}</div></section>
      <section class="cf-section"><h3>加速方案</h3><label class="cf-pair"><input type="checkbox" data-action="pair"> 包含怀表二选一（时光 / 英雄）</label>
        <small data-pair-note></small><div data-options></div><button class="cf-add" type="button" data-action="add-option">＋ 添加互斥方案</button></section>
      <section class="cf-section"><h3>记录备注</h3><label>数据来源<input data-pkg="source" value="${html(draft.source)}" placeholder="如：用户商城截图"></label><label>备注<textarea data-pkg="notes" rows="2" placeholder="记录道具识别、适用条件等信息">${html(draft.notes)}</textarea></label></section></div>
    <footer class="cf-editor-foot"><p class="cf-error" data-editor-error role="alert" hidden></p><div><button class="cf-plain" type="button" data-action="close">${trial?'关闭试算':'取消'}</button><button class="cf-save" type="${trial?'button':'submit'}" ${trial?'data-action="save-trial"':''}>${trial?'保存到我的礼包':'保存礼包'}</button></div></footer></form>`;
  document.body.append(dialog);
  const form=find(dialog,'form'), optionsRoot=find(dialog,'[data-options]'), pairBox=find(dialog,'[data-action=pair]');
  if (trial) {
    const identity = document.createElement('details');
    identity.className = 'cf-trial-identity';
    identity.innerHTML = '<summary>礼包名称与分类</summary>';
    find(form,'[data-price]').parentElement.append(identity);
    identity.append(find(form,'[data-identity]'));
    const notes = find(form,'textarea[data-pkg="notes"]').closest('section');
    const advanced = document.createElement('details');
    advanced.className = 'cf-trial-identity';
    advanced.innerHTML = '<summary>来源与备注</summary>';
    notes.querySelector('h3').remove();
    advanced.append(...notes.children);
    notes.append(advanced);
  }
  const field=key=>find(form,`[data-pkg="${key}"]`);
  const makeOption=(og,i,expand)=>{
    const sum=(type,key)=>og.items.filter(it=>it.type===type).reduce((n,it)=>n+it[key],0);
    const extra=og.items.map((it,index)=>({it,index})).filter(({it})=>!Object.hasOwn(watchNames,it.type)&&!Object.hasOwn(potions,it.type));
    const watches=pair?[i===0?'timeWatch':'heroWatch']:Object.keys(watchNames);
    const letter=String.fromCharCode(65+i%26)+(i>25?Math.floor(i/26):'');
    return `<details class="cf-option" data-option-index="${i}" ${expand?'open':''}><summary><b>方案 ${letter}</b><span class="cf-summary-text"><span data-option-label>${html(og.label || (pair?watchNames[watches[0]]:'固定内容'))}</span>${trial?'<span class="cf-option-quote" data-option-quote></span>':''}</span></summary><div class="cf-option-inner">
      ${watches.map(k=>durationInputs(k,watchNames[k],sum(k,'minutes'))).join('')}
      <details class="cf-option-fold" ${Object.keys(potions).some(k=>sum(k,'quantity')>0)?'open':''}><summary>药水数量</summary>
        <div class="cf-steppers">${Object.entries(potions).map(([k,n])=>stepper(k,n,sum(k,'quantity'))).join('')}</div><small>资源药水保留数量，不计价。</small></details>
      <div data-extras>${extra.map(({it,index})=>extraHTML(it,index,suggestedBooks.has(it))).join('')}</div>
      <div class="cf-extra-actions"><button type="button" class="cf-text" data-action="add-book">＋ 魔法书</button><button type="button" class="cf-text" data-action="add-skin">＋ 皮肤</button><button type="button" class="cf-text" data-action="add-other">＋ 其他道具</button></div>
      ${draft.options.length>1?'<button type="button" class="cf-text cf-remove-option" data-action="remove-option">移除此方案</button>':''}</div></details>`;
  };
  function paintOptions(openIndex=0){
    optionsRoot.classList.toggle('cf-paired',pair);
    pairBox.checked=pair;
    pairBox.disabled=!pair && draft.options.length!==1;
    find(form,'[data-pair-note]').textContent = COCEngine.watchBookChoice(draft.options)
      ? '两种怀表与万能之书三选一。万能之书按用途分开估价，符石只计一次。'
      : pair ? '两种怀表分别估价，同分时自动合并展示。'
      : draft.options.length>1 ? '多个方案互斥，每个方案各计一次通用符石。' : '同一方案内填写的道具可同时获得。';
    optionsRoot.innerHTML=draft.options.map((o,i)=>makeOption(o,i,i===openIndex || pair)).join('');
  }
  function optionData(card) {
    const og=draft.options[Number(card.dataset.optionIndex)], items=[];
    for (const type of Object.keys(watchNames)){
      if(!find(card,`[data-duration="${type}"]`)) continue;
      const minutes=durationValue(card,type);
      if (minutes) items.push({type,minutes});
    }
    for(const type of Object.keys(potions)){
      const quantity=numbered(find(card,`[data-count="${type}"]`));
      if (quantity) items.push({type,quantity});
    }
    for (const node of all(card,'[data-extra]')){
      const orig=og.items[Number(node.dataset.index)] || {};
      const quantity=numbered(find(node,'[data-field=quantity]'));
      if(node.dataset.extra==='book') {
        const type=find(node,'[data-field=book-type]').value;
        const book={...orig,type,quantity,savedMinutesPerBook:durationValue(node,'saved',true)};
        if(type==='universalBook')book.target=find(node,'[data-field=target]').value || null; else delete book.target;
        if (node.hasAttribute('data-suggested-duration')) suggestedBooks.add(book);
        items.push(book);
      } else {
        const name=find(node,'[data-field=item-name]').value.trim();
        const isSkin = node.dataset.extra === 'skin';
        items.push({...orig,type:isSkin?'skin':orig.type||'unknownItem',name:name||(isSkin?'皮肤':'未知道具'),quantity});
      }
    }
    const normalOrder=a=>[...a].sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b)));
    const unchanged=JSON.stringify(normalOrder(items))===JSON.stringify(normalOrder(og.items));
    return {...og,label:unchanged && og.label?og.label:labelFor(items),items};
  }
  function readPackage() {
    const sharedItems={...draft.sharedItems};
    Object.keys(runes).forEach(k=>{sharedItems[k]=numbered(find(form,`[data-count="${k}"]`));});
    const result={...draft, name:field('name').value.trim(),category:find(form,'[name=cf-cat]:checked').value,
      priceCoupons:numbered(field('priceCoupons')),sharedItems,options:all(optionsRoot,'[data-option-index]').map(optionData),
      source:field('source').value.trim(),notes:field('notes').value.trim()};
    if(field('priceYuanOverride').value==='')delete result.priceYuanOverride;
    else result.priceYuanOverride=numbered(field('priceYuanOverride'));
    return result;
  }
  function showError(text){const error=find(form,'[data-editor-error]');error.textContent=text;error.hidden=!text;}
  function invalidField() {
    return all(form,'input,textarea,select').find(el=>!el.checkValidity());
  }
  function preview() {
    const price=numbered(field('priceCoupons'));
    field('priceYuanOverride').placeholder=price>0?(price/app().state.settings.couponsPerYuan).toFixed(2):'自动换算';
    const pkg=readPackage(), hasRune=Object.values(pkg.sharedItems).some(Boolean);
    let estimate=null;
    const quotable = !invalidField() && pkg.priceCoupons>0 && (pkg.priceYuanOverride===undefined || pkg.priceYuanOverride>0) && pkg.name && pkg.options.some(o=>o.items.length || hasRune);
    if(quotable) {
      try {estimate=app().previewPackage(pkg);} catch { /* An incomplete draft has no quotable score. */ }
    }
    for(const node of all(form,'[data-preview]')){
      const key=node.dataset.preview, value=estimate?.[key];
      node.textContent=Number.isFinite(value)?(key==='rank'?'#'+value:value.toFixed(2)):'—';
    }
    all(optionsRoot,'[data-option-index]').forEach((node,i)=>{
      if (trial) {
        const quote = find(node,'[data-option-quote]');
        let result = null;
        if (quotable && (hasRune || pkg.options[i].items.length)) {
          try { result = app().previewPackage(pkg,pkg.options[i].id); } catch { /* Invalid input is reported on save. */ }
        }
        quote.textContent = result
          ? '综合 ' + COCEngine.formatDecimal(result.combinedScore) + ' · 纯加速 ' + COCEngine.formatDecimal(result.speedScore) + ' · 预计第 ' + result.rank + ' 名'
          : quotable && pkg.options[i].items.length ? '本方案待估价' : '填写价格与道具后显示试算结果';
      }
      const fallback = pair ? (i === 0 ? '时光怀表' : '英雄怀表') : '固定内容';
      const label = pkg.options[i].label;
      find(node,'[data-option-label]').textContent = (label && label !== '附赠道具') ? label : fallback;
    });
  }
  function revealInvalid(invalid) {
    for(let parent=invalid.parentElement;parent && parent!==dialog;parent=parent.parentElement) {if(parent.tagName==='DETAILS') parent.open=true;}
    invalid.focus(); invalid.reportValidity();
  }
  let previousCategory=draft.category;
  form.addEventListener('input',event=>{
    showError('');
    if(event.target.name==='cf-cat'){
      if(field('name').value.trim()===previousCategory || !field('name').value.trim()) field('name').value=event.target.value;
      previousCategory=event.target.value;
    }
    const extra = event.target.closest('[data-extra="book"]');
    if (extra && event.target.closest('[data-duration="saved"]')) {
      extra.removeAttribute('data-suggested-duration');
    }
    if (event.target.matches('[data-field="book-type"], [data-field="target"]')) {
      const type = find(extra,'[data-field="book-type"]').value;
      const target = find(extra,'[data-field="target"]')?.value || '';
      find(extra,'[data-village-advice]').innerHTML = villageButton(type);
      find(extra,'.cf-target').hidden = type !== 'universalBook';
      if (extra.hasAttribute('data-suggested-duration') || durationValue(extra,'saved',true) === null) {
        const estimate = suggestedBookMinutes(type, target);
        find(extra,'[data-duration="saved"]').outerHTML = durationInputs('saved','每本实际节省时间',estimate,true);
        extra.toggleAttribute('data-suggested-duration',estimate !== null);
      }
    }
    preview();
  });
  pairBox.addEventListener('change',()=>{
    const pkg=readPackage();
    if(pairBox.checked){
      const items=pkg.options[0].items, common=items.filter(it=>!Object.hasOwn(watchNames,it.type));
      pkg.options=['timeWatch','heroWatch'].map((type,i)=>{
        const itemsFor=[...items.filter(it=>it.type===type),...common];
        return {id:i===0?'time':'hero',label:labelFor(itemsFor),items:itemsFor};
      });
    } else {
      const a=pkg.options[0], b=pkg.options[1];
      // Preserve both sets when the user independently customized the contents.
      const extras=o=>o.items.filter(it=>!Object.hasOwn(watchNames,it.type));
      if(JSON.stringify(extras(a))!==JSON.stringify(extras(b))) {
        draft=pkg;pair=false;paintOptions();preview();return;
      }
      const both=[...a.items,...b.items.filter(it=>Object.hasOwn(watchNames,it.type))];
      pkg.options=[{id:'fixed',label:labelFor(both),items:both}];
    }
    draft=pkg;pair=pairBox.checked;paintOptions();preview();
  });
  form.addEventListener('click',event=>{
    const button=event.target.closest('button'); if(!button) return;
    const card=button.closest('[data-option-index]'), action=button.dataset.action;
    if(button.hasAttribute('data-step')){
      const input=find(button.parentElement,'input');
      input.value=Math.max(0,(numbered(input)||0)+Number(button.dataset.step));
      input.dispatchEvent(new Event('input',{bubbles:true}));return;
    }
    if(action==='close'){dialog.close();return;}
    if(action==='save-trial'){saveDraft();return;}
    if(action==='use-village') {
      const node=button.closest('[data-extra="book"]');
      const minutes=villageEstimate(find(node,'[data-field=book-type]').value);
      if (minutes !== null) {
        find(node,'[data-duration="saved"]').outerHTML=durationInputs('saved','每本实际节省时间',minutes,true);
        node.removeAttribute('data-suggested-duration');
        preview();
      }
      return;
    }
    if(action==='add-book'||action==='add-other'||action==='add-skin'){
      const item=action==='add-book'?{type:'unknownBook',quantity:1,savedMinutesPerBook:null}:
        {type:action==='add-skin'?'skin':'unknownItem',quantity:1};
      const extras=find(card,'[data-extras]');extras.insertAdjacentHTML('beforeend',extraHTML(item,-1));
      find(extras.lastElementChild,'select,input').focus();preview();return;
    }
    if(action==='remove-extra'){button.closest('[data-extra]').remove();preview();return;}
    if(action==='add-option' || action==='remove-option'){
      draft=readPackage();pair=false;
      let i=0;
      if(action==='add-option'){i=draft.options.length;draft.options.push({id:uid('option'),label:'',items:[]});}
      else draft.options.splice(Number(card.dataset.optionIndex),1);
      paintOptions(i);preview();
      if(action==='add-option')find(optionsRoot.lastElementChild,'input')?.focus();
    }
  });
  function saveDraft() {
    const bad=invalidField();
    if(bad){revealInvalid(bad);showError('请检查标出的输入项。');return;}
    try {
      const pkg=readPackage();
      if(!pkg.name){field('name').focus();throw new Error('请填写礼包名称。');}
      if(pkg.priceCoupons<=0){field('priceCoupons').focus();throw new Error('点券价格必须大于 0。');}
      if(pkg.priceYuanOverride!==undefined && pkg.priceYuanOverride<=0){field('priceYuanOverride').focus();throw new Error('实付人民币金额必须大于 0。');}
      if (!Object.values(pkg.sharedItems).some(Boolean) && pkg.options.some(o=>!o.items.length)) throw new Error('请为每个方案添加道具，或填写通用附赠符石。');
      if(app().savePackage(pkg)===false) throw new Error('礼包未能保存。');
      dialog.close();
    } catch(e){showError(e.message);}
  }
  form.addEventListener('submit',event=>{event.preventDefault();if(!trial) saveDraft();});
  dialog.addEventListener('click',event=>{
    if (event.target!==dialog) return;
    const bounds=dialog.getBoundingClientRect();
    if (event.clientX<bounds.left || event.clientX>bounds.right || event.clientY<bounds.top || event.clientY>bounds.bottom) dialog.close();
  });
  dialog.addEventListener('close',()=>{
    dialog.remove();
    const back = opener?.isConnected && opener !== document.body ? opener :
      document.querySelector('#detail-body:not([hidden]) [data-dt-edit]') || document.querySelector('.rank-row.selected');
    if (!back) return;
    back.focus({preventScroll:true});
    if (back !== opener) back.scrollIntoView({block:'nearest',behavior:'instant'});
  },{once:true});
  paintOptions();preview();dialog.showModal();field(trial?'priceCoupons':'name').focus({preventScroll:true});
}
  function openForge(offer) {
    if (document.getElementById('forge-dialog')?.open) return;
    const names = {CommonOre: '闪亮', RareOre: '璀璨', EpicOre: '星辉'};
    const entries = Object.entries(COCEngine.forgeUnits);
    const format = n => n.toLocaleString('zh-CN');
    const points = format(offer.points);
    const row = (label, amounts) => `<tr><th scope="row">${label}</th>${entries.map(([key]) =>
      `<td>${format(amounts[key])}</td>`).join('')}</tr>`;
    const dialog = document.createElement('dialog');
    dialog.id = 'forge-dialog';
    dialog.setAttribute('aria-labelledby', 'forge-title');
    dialog.innerHTML = `<div class="cf-form">
      <div class="cf-editor-head">
        <img width="48" height="48" src="assets/wiki/106000063.webp" alt="">
        <div><h2 id="forge-title">铸造令牌试算</h2><small>国服 · 暴雪战斧 · 已结束</small></div>
        <button type="button" class="cf-close" aria-label="关闭铸造令牌试算" autofocus>${icon('close')}</button>
      </div>
      <div class="forge-content">
        <p>国服活动已于 12 月 24 日 16:00 结束。这里可回算令牌奖励，<b>${points} 分</b>档包含战斧和升至 15 级的矿石。</p>
        <table aria-label="国服铸造令牌矿石奖励">
          <thead><tr><th scope="col">矿石</th>${entries.map(([key]) =>
            `<th scope="col"><img src="assets/wiki/res-${key}.webp" width="22" height="22" alt="">${names[key]}</th>`).join('')}</tr></thead>
          <tbody>${row(points + ' 分', offer.upgrade)}${row('全程合计', offer.total)}</tbody>
        </table>
        <small>合计已含 ${points} 分奖励，不含全服补偿或重复发放的矿石。</small>
        <div class="forge-label"><h3>我的估值（点券）</h3><button type="button" data-clear>清空</button></div>
        <div class="forge-prices">${entries.map(([key, unit]) =>
          `<label>每 ${unit} ${names[key]}<input type="number" min="0" step="any" inputmode="decimal" placeholder="—" autocomplete="off"
            aria-label="每 ${unit} 个${names[key]}矿石的点券估值" data-ore="${key}"></label>`).join('')}</div>
        <small data-help></small>
        <div class="forge-results" role="status" aria-atomic="true">
          <div>全程矿石估值<strong data-sum="total">—</strong></div>
          <div>其中 ${points} 分<strong data-sum="upgrade">—</strong></div>
        </div>
        <p class="forge-note">全程估值不代表购买令牌的额外收益。试算不保存，不计入排行。</p>
        <div class="forge-links"><a href="#wiki/upgrade/106000063">查看装备升级费用</a><a href="#wiki/upcoming/cn-forge-ore-compensation">矿石补偿说明</a><a href="${html(offer.noticeUrl)}" target="_blank" rel="noopener noreferrer">国服活动公告 ↗</a></div>
      </div>
    </div>`;
    document.body.append(dialog);
    const inputs = all(dialog, '[data-ore]');
    const help = find(dialog, '[data-help]');
    function recalc() {
      const rate = app().state.settings.couponsPerYuan;
      let estimate;
      help.textContent = `空白按 0 计算。当前每 ${rate} 点券折合 1 元。`;
      const invalid = inputs.some(input => !input.validity.valid);
      const edited = inputs.some(input => input.value !== '');
      if (invalid) help.textContent = '请填写大于或等于 0 的点券数。';
      else if (edited) {
        const prices = Object.fromEntries(inputs.map(input => [input.dataset.ore, numbered(input)]));
        try { estimate = COCEngine.estimateForge(offer, prices, rate); }
        catch (err) { help.textContent = err.message; }
      }
      help.classList.toggle('is-error', invalid || (!estimate && edited));
      for (const node of all(dialog, '[data-sum]')) {
        const key = node.dataset.sum;
        node.textContent = estimate
          ? COCEngine.formatDecimal(estimate[key]) + ' 点券 · ¥' + COCEngine.formatDecimal(estimate[key + 'Yuan'])
          : '—';
      }
    }
    dialog.addEventListener('input', recalc);
    find(dialog, '[data-clear]').addEventListener('click', () => {
      for (const input of inputs) input.value = '';
      recalc();
      inputs[0].focus();
    });
    find(dialog, '.cf-close').addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', e => {
      if (e.target === dialog) dialog.close();
    });
    window.addEventListener('storage', recalc);
    dialog.addEventListener('close', () => {
      window.removeEventListener('storage', recalc);
      dialog.remove();
    }, {once: true});
    recalc();
    dialog.showModal();
  }

  globalThis.COCForms = {renderSettings,openForge,openEditor,openTrial:() => openEditor(null,true)};
})();

