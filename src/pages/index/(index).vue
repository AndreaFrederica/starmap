<template>
  <q-page class="map-page" @keydown.esc="closeMapOverlays">
    <!-- Full-Bleed Continuous-Zoom 3D Real Star Map -->
    <StarMap3D
      ref="mapRef"
      :mission-centers="missionCenters"
      :catalog="bodyCatalog"
      :wormholes="availableWormholes"
      :reference-frame="referenceFrame"
      :custom-frame-origin-id="customFrameOriginId"
      :view-mode="viewMode"
      :star-size-scale="starSizeScale"
      :star-brightness-gain="starBrightnessGain"
      :planet-scale-boost="planetScaleBoost"
      :hdr-enabled="hdrEnabled"
      :hdr-bloom-enabled="hdrBloomEnabled"
      :hdr-bloom-strength="hdrBloomStrength"
      :origin="historicalRoute ? null : originBody"
      :destination="historicalRoute ? null : destBody"
      :selected-body="selectedBody"
      :active-route="activeRoute"
      :show-grid="showGrid"
      :show-wormholes="showWormholes"
      :show-orbits="showOrbits"
      :show-labels="showLabels"
      :show-route-endpoints="showRouteEndpoints"
      :show-solar-models="showSolarModels"
      :show-star-field="showStarField"
      :show-galaxy-layer="showGalaxyLayer"
      :show-observation-images="showObservationImages"
      :show-sky-background="showSkyBackground"
      :search-matches="mapSearchMatches"
      :search-target-id="searchTargetId"
      :flight-progress="historicalRoute ? historicalProgress : flightProgress"
      :is-navigating="Boolean(historicalRoute) || isNavigating"
      :relativistic-view="relativisticView"
      :cockpit-view="cockpitView"
      :follow-ship-nav="followShipNav"
      :live-beta="liveSpeedBeta"
      :ship-frame-ruler="liveNavMetrics?.shipFrameRemainder ?? null"
      :sim-epoch-ms="simEpochMs"
      :nav-launch-epoch-ms="navLaunchEpochMs"
      :selected-maneuver-node-id="activeManeuverNodeId"
      :parking-alt-km="nbodyParkingAltKm"
      :burn-phase-deg="nbodyBurnPhaseDeg"
      @select-body="onSelectBody"
      @context-body="onContextBody"
      @context-spacecraft="onContextSpacecraft"
      @select-maneuver-node="activeManeuverNodeId = $event"
      @adjust-maneuver-node="adjustManeuverNode"
      @add-maneuver-at-days="addManeuverNodeAtDays"
      @camera-telemetry="onCameraTelemetry"
      @pan-camera="followShipNav = false"
    />

    <!-- Top-Left: Clean Navigation Map Panel (Collapsible, White Card like Amap / StarRouteX) -->
    <div class="left-dock" :class="{ collapsed: panelCollapsed }">
      <!-- Search Bar Header -->
      <div class="search-card">
        <q-icon name="search" size="20px" color="grey-6" />
        <input
          ref="searchInput"
          v-model="searchQuery"
          type="search"
          enterkeyhint="search"
          class="search-input"
          aria-label="搜索星图"
          :placeholder="pickingTarget === 'origin' ? '搜索或点选起点' : pickingTarget === 'destination' ? '搜索或点选终点' : pickingTarget === 'waypoint' ? '搜索或点选途经点' : '搜索天体、星系或科幻作品…'"
          @focus="searchOpen = true"
          @input="searchOpen = true"
          @keydown.enter.prevent="openFirstSearchResult"
        />
        <button
          v-if="searchQuery"
          type="button"
          class="clear-btn"
          aria-label="清空搜索"
          @click="clearSearch"
        ><q-icon name="close" size="18px" /></button>
        <button type="button" class="collapse-btn search-filter-btn" aria-label="筛选搜索结果"
          :class="{ active: searchFiltersOpen || hasSearchFilters }" :aria-expanded="searchOpen && searchFiltersOpen"
          @click="toggleSearchFilters">
          <q-icon name="filter_list" size="20px" />
        </button>
        <button
          class="collapse-btn"
          :aria-expanded="!plannerCollapsed"
          :aria-label="plannerCollapsed ? '展开路线面板' : '收起路线面板'"
          @click="togglePlanner"
        >
          <q-icon :name="compactLayout ? 'route' : plannerCollapsed ? 'expand_more' : 'expand_less'" size="20px" />
        </button>

        <div v-if="searchOpen && (searchFiltersOpen || searchQuery.trim() || searchResults.length)" class="search-dropdown">
          <div v-if="searchFiltersOpen" class="search-filters">
            <label>类型
              <select v-model="searchCategory" aria-label="搜索天体类型">
                <option value="all">全部类型</option>
                <option v-for="category in searchCategories" :key="category" :value="category">{{ categoryLabel(category) }}</option>
              </select>
            </label>
            <label>最远距离（光年）
              <input v-model="searchMaxDistance" aria-label="搜索最远距离" type="number" min="0" placeholder="不限" />
            </label>
            <button v-if="hasSearchFilters" type="button" class="result-action" @click="resetSearchFilters">清除筛选</button>
          </div>
          <div v-if="!searchResults.length" class="search-empty" role="status">没有找到匹配的天体</div>
          <div
            v-for="item in searchResults"
            :key="item.id"
            class="search-row"
            @contextmenu.prevent.stop="onContextBody({ body: item, x: $event.clientX, y: $event.clientY, touch: false })"
          >
            <button type="button" class="row-main" @click="pickSearchResult(item)">
              <span class="row-dot" :style="{ backgroundColor: item.color }" />
              <span class="row-info">
                <span class="row-name">{{ item.zh }}</span>
                <span v-if="item.zh !== item.name" class="row-en">{{ item.name }}</span>
                <span class="row-meta">{{ bodyLocation(item) }} · {{ categoryLabel(item.category) }}</span>
                <span v-if="item.note" class="row-note">{{ item.note }}</span>
              </span>
            </button>
            <div class="row-actions">
              <button v-if="!pickingTarget" type="button" class="result-action" :class="{ active: isFavorite(item.id) }" :aria-pressed="isFavorite(item.id)" :aria-label="isFavorite(item.id) ? `取消收藏 ${item.zh}` : `收藏 ${item.zh}`" @click="toggleFavorite(item.id)">
                <q-icon :name="isFavorite(item.id) ? 'star' : 'star_border'" size="17px" /> 收藏
              </button>
              <button v-if="!pickingTarget" type="button" class="result-action" @click="openSearchPlace(item, true)">
                <q-icon name="forum" size="16px" /> 评价
              </button>
              <button v-if="canAddWaypoint" type="button" class="result-action" :disabled="isLastRouteStop(item)" @click="pickSearchEndpoint('waypoint', item)">
                {{ isLastRouteStop(item) ? '已在路线中' : '添加途经点' }}
              </button>
              <template v-if="pickingTarget !== 'waypoint'">
                <button type="button" class="result-action" @click="pickSearchEndpoint('origin', item)">设为起点</button>
                <button type="button" class="result-action" @click="pickSearchEndpoint('destination', item)">设为终点</button>
              </template>
            </div>
          </div>
        </div>
      </div>

      <!-- Main Route Planner / Active Navigation Card -->
      <div v-if="!plannerCollapsed" class="planner-card">
        <div v-if="compactLayout" class="sheet-header">
          <strong>{{ isNavigating ? '导航' : '航线规划' }}</strong>
          <button aria-label="收起路线面板" @click="mobilePlannerOpen = false"><q-icon name="close" size="20px" /></button>
        </div>
        <!-- ACTIVE NAVIGATION HUD -->
        <div v-if="historicalMission" class="param-panel">
          <div class="param-title-row">
            <strong>{{ historicalMission.name }}</strong>
            <q-btn flat dense icon="close" aria-label="退出任务回放" @click="clearHistoricalMission" />
          </div>
          <div class="param-muted">{{ historicalMission.summary }} · {{ isCloudMission ? '用户星历' : 'NASA/JPL Horizons' }}</div>
          <q-list dense class="q-mt-sm">
            <q-item v-for="event in historicalMission.events" :key="event.date" clickable @click="jumpToMissionEvent(event)">
              <q-item-section>{{ event.title }}</q-item-section>
              <q-item-section side>{{ event.date }}<small v-if="event.altitudeKm !== undefined">约 {{ event.altitudeKm.toLocaleString() }} km</small></q-item-section>
            </q-item>
          </q-list>
          <q-btn flat dense color="primary" label="查看全程航迹" @click="showMissionOverview" />
          <q-btn flat dense color="primary" label="聚焦航天器" @click="mapRef?.focusSpacecraft()" />
          <q-btn v-if="historicalMission.id === 'cassini'" flat dense color="primary" label="查看绕土星轨道" @click="showSaturnTour" />
        </div>
        <template v-else-if="isNavigating && activeRoute">
          <div class="nav-header-banner">
            <q-icon :name="currentNavStepIcon" size="26px" color="white" />
            <div class="nav-header-text">
              <div class="nav-step-title">{{ currentNavStep?.label ?? '巡航中' }}</div>
              <div class="nav-step-sub">{{ currentNavStep?.detail }}</div>
            </div>
          </div>

          <div class="nav-section">
            <div class="progress-row">
              <span>时间进度 {{ (flightProgress * 100).toFixed(1) }}%</span>
              <span>剩余航程 {{ formatDistanceLy(liveNavMetrics?.remainingLy ?? 0) }}</span>
            </div>
            <input
              class="nav-timeline"
              type="range"
              min="0"
              max="100000"
              step="1"
              :value="Math.round(flightProgress * 100000)"
              :style="{ '--progress': `${flightProgress * 100}%` }"
              aria-label="模拟导航时间进度"
              :aria-valuetext="`${(flightProgress * 100).toFixed(1)}%`"
              @input="seekNavigation"
            />

            <div class="metric-grid q-mt-md">
              <div class="metric-box">
                <div class="metric-k">瞬时航速</div>
                <div class="metric-v primary">{{ formatSpeed(liveSpeedKmS, liveSpeedBeta) }}</div>
              </div>
              <div class="metric-box">
                <div class="metric-k">洛伦兹因子 / 尺缩</div>
                <div class="metric-v">γ = {{ liveGamma.toFixed(2) }} ({{ (1 / Math.max(1, liveGamma)).toFixed(3) }}×)</div>
              </div>
              <div class="metric-box">
                <div class="metric-k">船上固有时已过</div>
                <div class="metric-v">{{ formatDurationSec(liveNavMetrics?.properTimeSec ?? 0) }}</div>
              </div>
              <div class="metric-box">
                <div class="metric-k">地球参考系已过</div>
                <div class="metric-v">{{ formatDurationSec(activeRoute.coordTimeSec * flightProgress) }}</div>
              </div>
              <div v-if="relativisticView && liveNavMetrics?.shipFrameRemainder" class="metric-box span-2">
                <div class="metric-k">船系本段余距</div>
                <div class="metric-v success">
                  {{ formatDistanceLy(liveNavMetrics.shipFrameRemainder.distanceLy) }}
                </div>
              </div>
            </div>

            <div class="nav-toggle-row">
              <button
                class="seg-btn"
                :class="{ active: followShipNav && !cockpitView }"
                @click="toggleFollowShipNav"
              >
                {{ followShipNav && !cockpitView ? '跟随飞船中' : '固定视角' }}
              </button>
              <button
                class="seg-btn"
                :class="{ active: cockpitView }"
                @click="toggleCockpitView"
              >
                {{ cockpitView ? '舱窗第一人称' : '驾驶舱视角' }}
              </button>
              <button
                class="seg-btn"
                :class="{ active: relativisticView }"
                @click="relativisticView = !relativisticView"
              >
                相对论
              </button>
            </div>

            <div class="nav-action-row">
              <button class="btn-outline" type="button" aria-label="重播导航" title="从出发时刻重新播放" @click="replayNavigation">
                <q-icon name="replay" size="18px" />
                重播
              </button>
              <button class="btn-danger flex-1" @click="stopNavigation">退出导航</button>
              <button class="btn-outline" @click="voiceEnabled = !voiceEnabled">
                <q-icon :name="voiceEnabled ? 'volume_up' : 'volume_off'" size="18px" />
              </button>
            </div>
          </div>
        </template>

        <!-- ROUTE PLANNER MODE -->
        <template v-else>
          <!-- Propulsion Mode Tabs (like Amap Driving/Transit/Walk tabs) -->
          <div class="mode-tab-bar">
            <button
              v-for="m in propulsionModes"
              :key="m.id"
              class="mode-tab"
              :class="{ active: propulsionMode === m.id }"
              @click="propulsionMode = m.id"
            >
              {{ m.label }}
            </button>
          </div>

          <!-- Origin / Destination Card -->
          <div class="od-section">
            <div class="od-inputs">
              <div class="od-line" @click.stop="focusSearchFor('origin')">
                <span class="dot-pin origin">起</span>
                <span class="od-text">{{ originBody?.zh || '选择起点' }}</span>
                <span class="od-sub">{{ originBody ? formatDistanceLy(originBody.distLy) : '' }}</span>
              </div>
              <div class="od-sep" />
              <template v-if="propulsionMode !== 'nbody_maneuver'">
                <div v-for="(stop, index) in resolvedWaypoints" :key="stop.index">
                  <div class="waypoint-row">
                    <span class="waypoint-number">{{ index + 1 }}</span>
                    <span class="od-text" :title="stop.body.zh">{{ stop.body.zh }}</span>
                    <button type="button" :disabled="index === 0" :aria-label="`上移途经点 ${index + 1}`" @click="moveWaypoint(index, -1)"><q-icon name="keyboard_arrow_up" /></button>
                    <button type="button" :disabled="index === resolvedWaypoints.length - 1" :aria-label="`下移途经点 ${index + 1}`" @click="moveWaypoint(index, 1)"><q-icon name="keyboard_arrow_down" /></button>
                    <button type="button" :aria-label="`移除途经点 ${index + 1}`" @click="removeWaypoint(stop.index)"><q-icon name="close" /></button>
                  </div>
                  <label v-if="waypointRefuelAvailable" class="waypoint-refuel">
                    <q-icon name="local_gas_station" size="16px" />
                    <span>可供补给</span>
                    <NonnegativeNumberInput
                      v-model="waypoints[stop.index]!.refuelTons"
                      :aria-label="`${stop.body.zh}第 ${index + 1} 站补给量（吨）`"
                    />
                    <span>吨</span>
                  </label>
                </div>
                <div v-if="resolvedWaypoints.length && !waypointRefuelAvailable" class="param-muted">
                  途经点补给适用于单级载具，星舰可选无补给或 LEO 油库起航。
                </div>
                <button type="button" class="waypoint-add" @click.stop="focusSearchFor('waypoint')"><q-icon name="add" /> 添加途经点</button>
              </template>
              <div class="od-line" @click.stop="focusSearchFor('destination')">
                <span class="dot-pin dest">终</span>
                <span class="od-text">{{ destBody?.zh || '选择终点' }}</span>
                <span class="od-sub">{{ destBody ? formatDistanceLy(destBody.distLy) : '' }}</span>
              </div>
            </div>
            <button class="swap-btn" title="交换起终点" @click="swapOD">
              <q-icon name="swap_vert" size="20px" />
            </button>
          </div>

          <!-- Quick Presets -->
          <div class="preset-row">
            <button
              v-for="p in routePresets"
              :key="p.label"
              class="preset-tag"
              @click="applyPreset(p)"
            >
              {{ p.label }}
            </button>
          </div>

          <!-- Selected Ship Row -->
          <div class="ship-selector-row" @click="shipDialogOpen = true">
            <div class="ship-info">
              <div class="ship-title">{{ selectedShip.zh }}</div>
              <div class="ship-meta">
                可用 Δv <strong>{{ formatDeltaV(shipAvailableDv) }}</strong> · 巡航 {{ selectedShip.cruiseAccelG }}g
              </div>
            </div>
            <span class="ship-action">更换 <q-icon name="chevron_right" size="16px" /></span>
          </div>

          <!-- Starship V3/V4 Orbital Depot Refuel Controls -->
          <div v-if="selectedShip.orbitalDepot" class="param-panel">
            <div class="param-title-row">
              <span>油库星舰在轨补给</span>
              <span class="param-muted">
                {{
                  depotRefuelMode === 'none'
                    ? '单发残余推进剂'
                    : depotRefuelMode === 'leo_depot'
                      ? `需约 ${selectedShip.orbitalDepot.tankerFlightsLeo} 次油轮加注`
                      : `HEEO 二次补给 (+${selectedShip.orbitalDepot.heeoBonusDvKmS} km/s)`
                }}
              </span>
            </div>
            <div class="seg-group q-mt-xs">
              <button
                class="seg-btn"
                :class="{ active: depotRefuelMode === 'none' }"
                @click="depotRefuelMode = 'none'"
              >
                无补给
              </button>
              <button
                class="seg-btn"
                :class="{ active: depotRefuelMode === 'leo_depot' }"
                @click="depotRefuelMode = 'leo_depot'"
              >
                LEO 油库满油
              </button>
              <button
                class="seg-btn"
                :class="{ active: depotRefuelMode === 'heeo_depot' }"
                @click="depotRefuelMode = 'heeo_depot'"
              >
                HEEO 二次补给
              </button>
            </div>
            <div class="param-title-row q-mt-sm">
              <span>{{ selectedShip.kickStage ? '上面级终端有效载荷' : '有效载荷' }}</span>
              <strong>{{ starshipPayloadTons }} t</strong>
            </div>
            <q-slider
              v-model="starshipPayloadTons"
              :min="0"
              :max="selectedShip.orbitalDepot.maxPayloadTons"
              :step="selectedShip.kickStage ? 5 : 10"
              color="primary"
              dense
            />
            <div v-if="selectedShip.kickStage" class="param-muted q-mt-xs">
              内置一次性三级：{{ selectedShip.kickStage.name }}（Isp {{ selectedShip.kickStage.ispSec }}s）
            </div>
          </div>

          <!-- Propulsion Parameter Slider -->
          <div v-if="propulsionMode === 'constant_accel' || propulsionMode === 'accel_coast_decel'" class="param-panel">
            <div class="param-title-row">
              <span>恒定推力加速度</span>
              <strong>{{ customAccelG.toFixed(2) }} g</strong>
            </div>
            <q-slider v-model="customAccelG" :min="0.05" :max="10" :step="0.05" color="primary" dense />
            <template v-if="propulsionMode === 'accel_coast_decel'">
              <div class="param-title-row coast-speed-row">
                <label for="coast-speed">目标巡航速度</label>
                <div class="coast-speed-controls">
                  <NonnegativeNumberInput
                    id="coast-speed"
                    :key="coastSpeedUnit"
                    v-model="displayCoastSpeed"
                    class="coast-speed"
                    :max="coastSpeedUnit === 'c' ? 1 : C_KM_S"
                    aria-describedby="coast-speed-hint"
                  />
                  <select v-model="coastSpeedUnit" class="coast-speed-unit" aria-label="巡航速度单位">
                    <option value="c">c</option>
                    <option value="km/s">km/s</option>
                  </select>
                </div>
              </div>
              <div id="coast-speed-hint" class="param-muted">加速 → 关机滑行 → 减速。留空或填 0 按飞船可用 Δv 自动规划。</div>
            </template>
          </div>

          <div v-else-if="propulsionMode === 'warp'" class="param-panel">
            <div v-if="selectedShip.curvatureSpeedC !== undefined" class="param-title-row">
              <span>曲率推进表观巡航速度</span>
              <strong>{{ selectedShip.curvatureSpeedC }} c</strong>
            </div>
            <template v-else>
              <div class="param-title-row">
                <span>曲速级别 (TNG)</span>
                <strong>Warp {{ customWarp.toFixed(1) }} ({{ warpFactorToSpeedC(customWarp).toFixed(0) }} c)</strong>
              </div>
              <q-slider v-model="customWarp" :min="1" :max="9.9" :step="0.1" color="primary" dense />
            </template>
          </div>

          <div v-else-if="propulsionMode === 'hyperspace'" class="param-panel">
            <div class="param-title-row">
              <span>超空间等级 (越小越快)</span>
              <strong>Class {{ customHyperClass.toFixed(1) }}</strong>
            </div>
            <q-slider v-model="customHyperClass" :min="0.3" :max="4.0" :step="0.1" color="primary" dense />
          </div>

          <div v-else-if="propulsionMode === 'nbody_maneuver'" class="param-panel">
            <div class="param-title-row">
              <span>停泊轨道 ({{ originBody?.zh || '地球' }})</span>
              <strong>{{ nbodyParkingAltKm }} km · 相位 {{ nbodyBurnPhaseDeg }}°</strong>
            </div>
            <div class="nbody-dual-sliders">
              <q-slider v-model="nbodyParkingAltKm" :min="200" :max="25000" :step="200" color="grey-7" dense />
              <q-slider v-model="nbodyBurnPhaseDeg" :min="0" :max="360" :step="2" color="grey-7" dense />
            </div>

            <!-- Multi-Node Selector Bar -->
            <div class="node-list-bar">
              <button
                v-for="(node, idx) in orderedManeuverNodes"
                :key="node.id"
                class="node-pill"
                :class="{ active: node.id === activeManeuverNodeId }"
                @click="activeManeuverNodeId = node.id"
              >
                #{{ idx + 1 }} {{ node.label }}
              </button>
              <button class="node-add-btn" @click="addManeuverNodeAtDays()">+ 添加节点</button>
            </div>

            <!-- Active Maneuver Node 3-Axis KSP Handles -->
            <div v-if="activeManeuverNode" class="active-node-editor">
              <div class="param-title-row">
                <span>点火时刻 (T+ 天)</span>
                <strong>T + {{ activeManeuverNode.tDays.toFixed(1) }} 天</strong>
              </div>
              <q-slider
                v-model="activeManeuverNode.tDays"
                :min="0"
                :max="nbodyHorizonDays"
                :step="0.001"
                color="primary"
                dense
              />

              <div class="param-title-row">
                <span class="handle-lbl pro">顺行 / 逆行 (Prograde)</span>
                <strong>{{ activeManeuverNode.progradeKmS >= 0 ? '+' : '' }}{{ activeManeuverNode.progradeKmS.toFixed(2) }} km/s</strong>
              </div>
              <q-slider v-model="activeManeuverNode.progradeKmS" :min="-6" :max="12" :step="0.05" color="green-7" dense />

              <div class="param-title-row">
                <span class="handle-lbl norm">法向 / 反法向 (Normal)</span>
                <strong>{{ activeManeuverNode.normalKmS >= 0 ? '+' : '' }}{{ activeManeuverNode.normalKmS.toFixed(2) }} km/s</strong>
              </div>
              <q-slider v-model="activeManeuverNode.normalKmS" :min="-5" :max="5" :step="0.05" color="purple-6" dense />

              <div class="param-title-row">
                <span class="handle-lbl rad">径向向外 / 向内 (Radial)</span>
                <strong>{{ activeManeuverNode.radialKmS >= 0 ? '+' : '' }}{{ activeManeuverNode.radialKmS.toFixed(2) }} km/s</strong>
              </div>
              <q-slider v-model="activeManeuverNode.radialKmS" :min="-5" :max="5" :step="0.05" color="cyan-7" dense />

              <div class="node-footer-actions">
                <button class="nbody-preset" @click="zeroActiveNode">本节点归零</button>
                <button
                  v-if="maneuverNodes.length > 1"
                  class="nbody-preset danger"
                  @click="removeActiveNode"
                >
                  删除节点
                </button>
              </div>
            </div>

            <div class="param-title-row q-mt-sm">
              <span>局部积分误差容差</span>
              <strong>{{ Number((10 ** nbodyToleranceLog).toPrecision(3)) }} m</strong>
            </div>
            <q-slider v-model="nbodyToleranceLog" aria-label="局部积分误差容差" :min="-3" :max="3" :step="0.25" dense />
            <div class="param-title-row">
              <span>积分步长上限</span>
              <strong>{{ formatDurationSec(nbodyMaxStepSec) }}</strong>
            </div>
            <q-slider v-model="nbodyStepLog" aria-label="积分步长上限" :min="0" :max="5.8" :step="0.1" dense />
            <div v-if="nbodyPending" class="param-muted" role="status">正在更新多体轨道…</div>
            <div v-else-if="nbodyError" class="text-negative" role="alert">{{ nbodyError }}</div>

            <div class="param-title-row q-mt-xs">
              <span>多体推演时长</span>
              <div class="horizon-pills">
                <button
                  v-for="d in [7, 30, 180, 365, 900]"
                  :key="d"
                  class="h-chip"
                  :class="{ active: nbodyHorizonDays === d }"
                  @click="nbodyHorizonDays = d"
                >
                  {{ d >= 365 ? `${(d / 365).toFixed(0)}年` : `${d}天` }}
                </button>
              </div>
            </div>

            <div class="nbody-quick-row">
              <button class="nbody-preset" @click="applyNBodyExperiment('lunar')">地月 2 节点</button>
              <button class="nbody-preset" @click="applyNBodyExperiment('mars')">地火 3 节点</button>
              <button class="nbody-preset" @click="applyNBodyExperiment('jupiter')">木星 2 节点</button>
            </div>
          </div>

          <div v-else-if="propulsionMode === 'hohmann'" class="param-panel">
            <div class="param-title-row">
              <span>飞行时间倍率</span>
              <strong>{{ hohmannSpeedFactor.toFixed(1) }}×</strong>
            </div>
            <q-btn outline dense no-caps color="primary" icon="event" label="发射窗口"
              :disable="!hohmannWindowRoute" @click="timePaused = true; hohmannWindowOpen = true" />
            <q-slider
              v-model="hohmannSpeedFactor"
              :min="1"
              :max="MAX_HOHMANN_SPEED_FACTOR"
              :step="0.1"
              :color="hohmannSpeedFactor > 1.02 ? 'amber-8' : 'primary'"
              dense
            />
            <div class="nbody-quick-row q-mb-xs">
              <button
                class="nbody-preset"
                :class="{ active: hohmannSpeedFactor <= 1.02 }"
                @click="hohmannSpeedFactor = 1.0"
              >
                霍曼基准 1×
              </button>
              <button
                class="nbody-preset"
                :class="{ active: Math.abs(hohmannSpeedFactor - 1.8) < 0.15 }"
                @click="hohmannSpeedFactor = 1.8"
              >
                快速转移 1.8×
              </button>
              <button
                class="nbody-preset"
                :class="{ active: hohmannSpeedFactor === 3 }"
                @click="hohmannSpeedFactor = 3.0"
              >
                极速直飞 3×
              </button>
              <button
                class="nbody-preset"
                :class="{ active: hohmannSpeedFactor === 10 }"
                @click="hohmannSpeedFactor = 10"
              >
                高能直飞 10×
              </button>
            </div>
            <div v-if="hohmannSpeedFactor <= 1.02" class="param-title-row q-mt-xs">
              <span>搜索单次无动力引力辅助</span>
              <q-toggle v-model="enableGravityAssist" color="positive" dense />
            </div>

          </div>

          <div v-if="propulsionMode !== 'nbody_maneuver'" class="param-panel">
            <!-- Departure Parking Orbit Parameters -->
            <div class="param-title-row q-mt-sm">
              <span>出发轨道近心点</span>
              <strong>{{ formatDistanceLy(departureParkingAltitude / LY_IN_KM) }} · e={{ originOrbitEcc.toFixed(2) }}</strong>
            </div>
            <q-slider
              v-model="departureParkingAltitude"
              :min="departureParkingScale ? 0.001 : 150"
              :max="departureParkingScale ? departureParkingScale * 1.4 : 36000"
              :step="departureParkingScale ? 0.001 : 50"
              color="cyan-7"
              dense
            />
            <div v-if="!departureParkingScale" class="nbody-quick-row q-mb-xs">
              <button
                class="nbody-preset"
                :class="{ active: originOrbitEcc < 0.05 && originOrbitAltKm <= 400 }"
                @click="
                  originOrbitAltKm = 200;
                  originOrbitEcc = 0;
                "
              >
                LEO 200km 圆轨
              </button>
              <button
                class="nbody-preset"
                :class="{ active: originOrbitEcc >= 0.55 }"
                @click="
                  originOrbitAltKm = 300;
                  originOrbitEcc = 0.7;
                "
              >
                HEEO 高椭圆 e=0.7
              </button>
            </div>
            <q-slider
              v-model="originOrbitEcc"
              :min="0"
              :max="0.85"
              :step="0.05"
              color="cyan-7"
              dense
            />
            <div class="param-title-row q-mt-xs">
              <span>出发点火位置 (真近点角 ν)</span>
              <strong>
                {{
                  originBurnAnomalyDeg === 0
                    ? '0° (近心点 Pe)'
                    : originBurnAnomalyDeg === 180
                      ? '180° (远心点 Ap)'
                      : `${originBurnAnomalyDeg}°`
                }}
              </strong>
            </div>
            <q-slider
              v-model="originBurnAnomalyDeg"
              :min="0"
              :max="360"
              :step="15"
              color="cyan-7"
              dense
            />

            <!-- Target Capture Orbit Parameters -->
            <div class="param-title-row q-mt-sm">
              <span>目标轨道捕获方式</span>
              <span class="param-muted">
                {{
                  targetCaptureMode === 'auto'
                    ? '自动推荐'
                    : targetCaptureMode === 'circular'
                      ? '圆轨停泊'
                      : targetCaptureMode === 'elliptical'
                        ? `椭圆 e=${targetOrbitEcc.toFixed(2)}`
                        : targetCaptureMode === 'aerobrake'
                          ? '推进制动（旧气动设定）'
                          : '飞掠不制动'
                }}
              </span>
            </div>
            <div class="seg-group q-mt-xs">
              <button
                class="seg-btn"
                :class="{ active: targetCaptureMode === 'auto' }"
                @click="targetCaptureMode = 'auto'"
              >
                自动
              </button>
              <button
                class="seg-btn"
                :class="{ active: targetCaptureMode === 'circular' }"
                @click="targetCaptureMode = 'circular'"
              >
                圆轨
              </button>
              <button
                class="seg-btn"
                :class="{ active: targetCaptureMode === 'elliptical' }"
                @click="targetCaptureMode = 'elliptical'"
              >
                椭圆
              </button>
              <button
                class="seg-btn"
                :class="{ active: targetCaptureMode === 'flyby' }"
                @click="targetCaptureMode = 'flyby'"
              >
                飞掠
              </button>
            </div>

            <template v-if="targetCaptureMode !== 'flyby' && (targetCaptureMode !== 'auto' || arrivalParkingScale)">
              <div class="param-title-row q-mt-xs">
                <span>目标近心点高度</span>
                <strong>{{ formatDistanceLy(arrivalParkingAltitude / LY_IN_KM) }}</strong>
              </div>
              <q-slider
                v-model="arrivalParkingAltitude"
                :min="arrivalParkingScale ? 0.001 : 100"
                :max="arrivalParkingScale ? arrivalParkingScale * 1.4 : 50000"
                :step="arrivalParkingScale ? 0.001 : 100"
                color="indigo-6"
                dense
              />
            </template>

            <template v-if="targetCaptureMode === 'elliptical'">
              <div class="param-title-row q-mt-xs">
                <span>目标轨道偏心率 (e)</span>
                <strong>{{ targetOrbitEcc.toFixed(2) }}</strong>
              </div>
              <q-slider
                v-model="targetOrbitEcc"
                :min="0.05"
                :max="0.95"
                :step="0.05"
                color="indigo-6"
                dense
              />
            </template>
          </div>
          <div class="param-panel">
            <q-expansion-item dense :label="propulsionMode === 'nbody_maneuver' ? '多体出发轨道面' : '出发与到达轨道面'" class="q-mt-sm">
              <div v-for="(orbit, side) in parkingOrientations" v-show="side === 'departure' || targetCaptureMode !== 'flyby'" :key="side" class="q-mb-sm">
                <template v-if="side === 'departure' || propulsionMode !== 'nbody_maneuver'">
                <q-toggle v-model="orbit.manual" dense :label="side === 'departure' ? '指定出发轨道面' : '指定到达轨道面'" />
                <div v-if="orbit.manual" class="row q-col-gutter-xs q-mt-xs">
                  <div v-for="(label, index) in parkingAngleLabels" :key="label" class="col-6">
                    <q-input :model-value="orbit.angles[index]" @update:model-value="value => setParkingAngle(orbit.angles, index, value)"
                      dense outlined type="number" min="0" :max="index === 0 ? 180 : 360" step="any" :label="label" />
                  </div>
                </div>
                </template>
              </div>
              <div class="text-caption">轨道角度以 J2000 黄道面为基准。启用手动轨道面后，真近点角指定该端的点火位置。</div>
            </q-expansion-item>
          </div>

          <!-- Route Summary Card -->
          <div v-if="activeRoute" class="route-result">
            <div v-if="activeRoute.legs" class="param-muted">{{ activeRoute.subtitle }}</div>
            <div v-else-if="activeRoute.speedReferenceBodyId === 'sgr-a' && activeRoute.mode === 'hohmann'" class="param-muted">
              {{ activeRoute.subtitle }}
            </div>
            <div v-if="orbitPreviews.length" class="row q-gutter-xs q-mb-sm" aria-label="预估轨道">
              <q-btn v-for="(orbit, index) in orbitPreviews" :key="index" flat dense no-caps color="primary"
                :label="`${orbit.bodyZh} · ${orbit.isFlyby ? '预估飞掠' : '预估轨道'}`"
                @click="mapRef?.focusEncounterOrbit(orbit)" />
            </div>
            <div class="result-head">
              <div>
                <div class="result-time">{{ formatDurationSec(activeRoute.properTimeSec) }}</div>
                <div class="result-sub">
                  {{ formatDistanceLy(activeRoute.legs ? activeRoute.pathDistanceLy : activeRoute.directDistanceLy) }}
                  <template v-if="activeRoute.peakGamma > 1.02">
                    · 地球耗时 {{ formatDurationSec(activeRoute.coordTimeSec) }}
                  </template>
                </div>
              </div>
              <span class="status-tag" :class="activeRoute.feasible ? 'ok' : 'warn'">
                {{ activeRoute.feasible ? 'Δv 充裕' : '超包线' }}
              </span>
            </div>

            <!-- Delta-V Budget -->
            <div class="dv-block">
              <div class="dv-row">
                <span>
                  {{ activeRoute.peakGamma > 1.02 && (activeRoute.mode === 'constant_accel' || activeRoute.mode === 'accel_coast_decel') ? '相对论 Δv（快度预算）' : '所需 Δv' }}
                  <strong>{{ formatDeltaV(activeRoute.requiredDeltaVKmS) }}</strong>
                </span>
                <span :class="activeRoute.feasible ? 'txt-ok' : 'txt-warn'">
                  {{ activeRoute.itineraryFuel ? '最高单段 ' : '' }}
                  {{ Math.min(999, Math.round(activeRoute.deltaVUtilization * 100)) }}%
                </span>
              </div>
              <div class="dv-bar">
                <div
                  class="dv-bar-fill"
                  :class="activeRoute.feasible ? 'ok' : 'warn'"
                  :style="{ width: `${Math.min(100, activeRoute.deltaVUtilization * 100)}%` }"
                />
              </div>
              <div class="dv-caption">
                {{ activeRoute.feasibilityNote }} · {{ activeRoute.speedReferenceBodyId
                  ? `相对${bodiesById.get(activeRoute.speedReferenceBodyId)?.zh ?? activeRoute.speedReferenceBodyId}峰值`
                  : activeRoute.mode === 'hohmann' && activeRoute.legs?.length ? '各航段峰值的最大值' : '峰值' }}
                {{ formatSpeed(activeRoute.peakVelKmS, activeRoute.peakBeta) }}
              </div>
              <div v-if="activeRoute.mode === 'hohmann' && activeRoute.hohmannInfo" class="dv-caption">
                出发点火 {{ formatDeltaV(activeRoute.hohmannInfo.departureBurnKmS) }} ·
                抵达制动 {{ formatDeltaV(activeRoute.hohmannInfo.arrivalBurnKmS) }}
                <br />
                按当前出发日期和飞行时间求解，Δv 随发射窗口变化。
              </div>
              <div v-if="activeRoute.sublightMass" class="dv-caption">
                干重 {{ formatMassTons(activeRoute.sublightMass.dryTons) }} · 出发湿重
                {{ formatMassTons(activeRoute.sublightMass.departureTons) }}
                <br />
                最低出发湿重 {{ formatMassTons(activeRoute.sublightMass.minimumDepartureTons) }}
                <br />
                最低推进剂 {{ formatMassTons(activeRoute.propellantNeededTons) }} /
                装载 {{ formatMassTons(activeRoute.sublightMass.loadedPropellantTons) }}
                <br />
                <template v-if="activeRoute.propellantNeededTons > activeRoute.sublightMass.loadedPropellantTons">
                  缺 {{ formatMassTons(activeRoute.propellantNeededTons - activeRoute.sublightMass.loadedPropellantTons) }}
                </template>
                <template v-else>
                  抵达余量 {{ formatMassTons(activeRoute.sublightMass.arrivalPropellantTons) }}
                </template>
              </div>
              <div v-if="activeRoute.itineraryFuel" class="dv-caption">
                合计补给 {{ formatMassTons(activeRoute.itineraryFuel.suppliedTons) }}
                <template v-if="activeRoute.itineraryFuel.arrivalTons !== null">
                  · 全程消耗 {{ formatMassTons(activeRoute.propellantNeededTons) }}
                  · 抵达余量 {{ formatMassTons(activeRoute.itineraryFuel.arrivalTons) }}
                </template>
              </div>
            </div>

            <!-- Expandable Turn-by-Turn Details -->
            <div class="details-toggle" @click="showDetails = !showDetails">
              <span>航段详情与物理说明 ({{ activeRoute.steps.length }} 步)</span>
              <q-icon :name="showDetails ? 'expand_less' : 'expand_more'" size="18px" />
            </div>

            <div v-if="showDetails" class="details-body">
              <div v-for="supply in activeRoute.itineraryFuel?.stops" :key="supply.waypointIndex" class="note-item">
                {{ supply.bodyName }}补给 ·
                实际加注 {{ formatMassTons(supply.receivedTons) }} /
                可供 {{ formatMassTons(supply.availableTons) }} ·
                出站燃料 {{ formatMassTons(supply.departureTons) }}
              </div>
              <div v-for="(n, i) in activeRoute.notes" :key="`n-${i}`" class="note-item">
                {{ n }}
              </div>
              <div v-for="(s, idx) in activeRoute.steps" :key="`s-${idx}`" class="step-row">
                <span class="step-idx">{{ idx + 1 }}</span>
                <div>
                  <div class="step-name">{{ s.label }}</div>
                  <div class="step-desc">{{ s.detail }}</div>
                  <div v-if="sublightBurnMass.has(idx)" class="step-desc">
                    最低装载条件下消耗 {{ formatMassTons(sublightBurnMass.get(idx)!) }}
                  </div>
                </div>
              </div>
            </div>

            <div class="nav-action-row q-mt-sm">
              <button class="btn-primary flex-1" :disabled="activeRoute.pointsLy.length < 2 || nbodyPending" @click="startNavigation">
                <q-icon name="navigation" size="18px" />
                <span>开始模拟导航</span>
              </button>
              <button
                class="btn-outline"
                :title="shareCopied ? '链接已复制到剪贴板' : '生成并复制当前航线分享链接'"
                @click="copyShareLink"
              >
                <q-icon :name="shareCopied ? 'check' : 'share'" size="17px" />
                <span>{{ shareCopied ? '已复制' : '分享' }}</span>
              </button>
            </div>
          </div>
        </template>
      </div>
    </div>

    <!-- Top Horizontal Category Quick-Jump Pills (Clean White Floating Pills) -->
    <div class="top-bar-right">
      <div class="cat-pill-group">
        <button
          v-for="cat in quickScaleJumps"
          :key="cat.id"
          class="white-pill"
          :title="cat.id === 'extragalactic' || cat.id === 'local_group' ? '点击淡紫色星系点可选中' : undefined"
          @click="jumpToPresetScale(cat)"
        >
          {{ cat.label }}
        </button>
        <button v-if="!compactLayout" class="white-pill" @click="messierCatalogOpen = true">梅西耶目录</button>
      </div>

      <!-- Reference Frame Selector (Inertial + KSP Principia Rotating Frames) -->
      <div class="frame-card">
        <span class="frame-label">参考系</span>
        <div class="frame-seg">
          <button
            v-for="f in primaryFrames"
            :key="f.id"
            class="frame-item"
            :class="{ active: referenceFrame === f.id }"
            :title="`${f.zh}：${f.description}`"
            @click="referenceFrame = f.id"
          >
            {{ f.shortZh }}
          </button>
          <button
            class="frame-item more-btn"
            :class="{ active: isSecondaryFrameActive }"
            @click="frameMenuOpen = !frameMenuOpen"
          >
              {{ compactLayout || isSecondaryFrameActive ? currentFrameShortLabel : '更多' }}
            <q-icon name="expand_more" size="14px" />
          </button>
        </div>

        <div v-if="frameMenuOpen" class="frame-dropdown">
          <div class="frame-drop-title">惯性参考系 / 银河系</div>
          <div
            v-for="f in REFERENCE_FRAMES"
            :key="f.id"
            class="frame-drop-row"
            :class="{ active: referenceFrame === f.id }"
            @click="selectFrame(f.id)"
          >
            <div class="fd-name">{{ f.zh }}</div>
            <div class="fd-desc">{{ f.description }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Right-Edge Vertical Map Toolbar (Amap / Google Maps Style) -->
    <div class="right-map-tools">
      <button
        v-if="compactLayout"
        class="tool-item"
        :class="{ active: mobileToolsOpen }"
        :aria-expanded="mobileToolsOpen"
        aria-label="地图工具"
        @click="toggleMobileTools"
      >
        <q-icon name="tune" size="20px" />
        <span>工具</span>
      </button>
      <div class="tool-group" :class="{ 'is-open': mobileToolsOpen }">
      <button class="tool-item" aria-label="云端星表编辑器" @click="closeMapOverlays(); cloudEditorOpen = true">
        <q-icon name="edit" size="18px" />
        <span>编辑</span>
      </button>
      <button class="tool-item" aria-label="图层设置" @click="closeMapOverlays(); layersOpen = true">
        <q-icon name="layers" size="18px" />
        <span>图层</span>
      </button>
      <button class="tool-item" aria-label="星表导览" @click="closeMapOverlays(); catalogOpen = true">
        <q-icon name="manage_search" size="18px" />
        <span>星表</span>
      </button>
      <button
        v-if="compactLayout"
        class="tool-item"
        aria-label="梅西耶目录"
        @click="mobileToolsOpen = false; messierCatalogOpen = true"
      >
        <q-icon name="collections" size="18px" />
        <span>梅西耶</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: leaderboardOpen }"
        title="扫星榜 · 热门目的地 · 收藏 · 最新打卡"
        @click="leaderboardOpen = true"
      >
        <q-icon name="emoji_events" size="18px" color="amber-8" />
        <span>榜单</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: communityAccount }"
        :title="communityAccount ? `已登录为 ${communityAccount.username}` : '登录或注册账号'"
        @click="accountOpen = true"
      >
        <q-icon name="account_circle" size="18px" />
        <span>账号</span>
      </button>
      <div class="tool-divider" />
      <button
        class="tool-item"
        :class="{ active: viewMode === '2d' }"
        :title="viewMode === '2d' ? '2D 俯视 · 拖拽平移，点击切回 3D' : '3D 视角 · 拖拽旋转，点击切换 2D'"
        :aria-pressed="viewMode === '2d'"
        @click="toggleMapView"
      >
        <q-icon :name="viewMode === '2d' ? 'map' : 'view_in_ar'" size="18px" />
        <span>{{ viewMode === '2d' ? '2D' : '3D' }}</span>
      </button>
      <div class="tool-divider" />
      <button class="tool-item" :class="{ active: showOrbits }" title="显示/隐藏行星轨道" @click="showOrbits = !showOrbits">
        <q-icon name="track_changes" size="18px" />
        <span>轨道</span>
      </button>
      <button class="tool-item" :class="{ active: showGrid }" title="显示/隐藏参考系网格" @click="showGrid = !showGrid">
        <q-icon name="grid_on" size="18px" />
        <span>网格</span>
      </button>
      <button class="tool-item" :class="{ active: showWormholes }" title="显示/隐藏科幻航道" @click="showWormholes = !showWormholes">
        <q-icon name="hub" size="18px" />
        <span>航道</span>
      </button>
      <button class="tool-item" :class="{ active: showLabels }" title="显示/隐藏天体标注" @click="showLabels = !showLabels">
        <q-icon name="label" size="18px" />
        <span>标注</span>
      </button>
      <button class="tool-item" :class="{ active: showRouteEndpoints }" type="button"
        aria-label="显示起点和终点" :aria-pressed="showRouteEndpoints" title="显示/隐藏起点和终点"
        @click="showRouteEndpoints = !showRouteEndpoints">
        <q-icon name="flag" size="18px" />
        <span>起终点</span>
      </button>
      <button
        class="tool-item"
        :class="{ active: displayPopoverOpen }"
        title="调节星体大小与亮度增益"
        @click.stop="displayPopoverOpen = !displayPopoverOpen"
      >
        <q-icon name="tune" size="18px" />
        <span>显示</span>
      </button>
      <div class="tool-divider" />
      <button class="tool-item" title="放大" @click="mapRef?.zoomByFactor(0.6)">
        <q-icon name="add" size="20px" />
      </button>
      <button class="tool-item" title="缩小" @click="mapRef?.zoomByFactor(1.65)">
        <q-icon name="remove" size="20px" />
      </button>
      <button class="tool-item" title="居中航线" @click="mapRef?.focusCameraOnRoute()">
        <q-icon name="my_location" size="18px" />
      </button>
      <div class="tool-divider" />
      <button class="tool-item" title="重置所有已保存设置" @click="resetSavedSettings">
        <q-icon name="settings_backup_restore" size="17px" />
        <span>重置</span>
      </button>
      </div>

      <!-- Display Settings Popover (Star Size, Brightness Gain, Planet Scale) -->
      <div v-if="displayPopoverOpen" class="display-popover" @click.stop>
        <div class="dp-head">
          <span>显示与亮度增益</span>
          <button class="dp-reset" @click="resetDisplaySliders">默认</button>
        </div>
        <div class="dp-row">
          <span>恒星显示大小</span>
          <strong>{{ starSizeScale.toFixed(2) }}×</strong>
        </div>
        <q-slider v-model="starSizeScale" :min="0.5" :max="2.5" :step="0.05" color="primary" dense />

        <div class="dp-row q-mt-xs">
          <span>星体亮度增益</span>
          <strong>{{ starBrightnessGain.toFixed(2) }}×</strong>
        </div>
        <q-slider v-model="starBrightnessGain" :min="0.4" :max="2.5" :step="0.05" color="amber-8" dense />

        <div class="dp-row q-mt-xs">
          <span>行星模型放大</span>
          <strong>{{ planetScaleBoost === 1 ? '1× (真实比例)' : `${planetScaleBoost}×` }}</strong>
        </div>
        <q-slider v-model="planetScaleBoost" :min="1" :max="50" :step="1" color="indigo-6" dense />

        <div class="dp-row q-mt-sm items-center">
          <span>HDR 高动态亮度</span>
          <q-toggle v-model="hdrEnabled" color="primary" dense />
        </div>
        <div class="dp-row items-center">
          <span>星体辉光 (Bloom · 较耗性能)</span>
          <q-toggle v-model="hdrBloomEnabled" color="amber-8" dense />
        </div>
        <template v-if="hdrBloomEnabled">
          <div class="dp-row">
            <span>辉光强度</span>
            <strong>{{ hdrBloomStrength.toFixed(2) }}</strong>
          </div>
          <q-slider v-model="hdrBloomStrength" :min="0" :max="1.5" :step="0.05" color="amber-8" dense />
        </template>
      </div>
    </div>

    <!-- Bottom Dynamic Continuous Scale Bar & Time Warp Clock -->
    <div class="bottom-status-bar">
      <div class="time-warp-controls">
        <button
          class="tw-btn"
          :aria-label="playbackPaused ? '继续播放' : '暂停播放'"
          :title="playbackPaused ? '继续播放' : '暂停播放'"
          @click="togglePlaybackPause"
        >
          <q-icon :name="playbackPaused ? 'play_arrow' : 'pause'" size="16px" />
        </button>
        <button class="tw-date" type="button" aria-label="选择模拟日期和时间" @click="openCalendar">
          {{ formattedSimDate }}
          <q-icon name="event" size="14px" />
        </button>
        <TimeWarpControl v-if="isNavigating" v-model="simSpeed" :rates="NAVIGATION_RATES" label="导航倍速"
          :title="activeRoute ? `全程播放约 ${formatDurationSec(navigationPlaybackSeconds(activeRoute.coordTimeSec) / simSpeed)}` : '导航倍速'" />
        <TimeWarpControl v-else :model-value="timeWarpSecPerSec" :rates="CLOCK_RATES" label="星图时钟倍率" @update:model-value="setTimeWarp" />
        <button class="tw-btn" title="重置为当前现实时间" @click="resetSimTime">
          <q-icon name="restart_alt" size="15px" />
        </button>
      </div>
      <span class="status-sep" />
      <div class="scale-readout">
        <span class="scale-bar-line" />
        <span class="scale-val">{{ formatDistanceLy(cameraTelemetry.camDistLy) }}</span>
      </div>
      <span class="status-sep" />
      <span class="status-meta">
        实体 {{ cameraTelemetry.visibleMeshes }} / 裁剪 {{ cameraTelemetry.culledMeshes }}
      </span>
    </div>
    <div v-if="historicalMission && historicalRoute" class="mission-playback">
      <button type="button" title="打开任务时间线" @click="openCalendar">{{ historicalMission.name }}</button>
      <input type="range" min="0" max="100000" :value="Math.round(historicalProgress * 100000)"
        aria-label="历史任务进度" @input="seekHistoricalMission" />
      <button type="button" aria-label="退出任务回放" @click="clearHistoricalMission"><q-icon name="close" size="18px" /></button>
    </div>
    <SimulationCalendar
      v-model:open="calendarOpen"
      :epoch-ms="simEpochMs"
      :active-mission="historicalMission"
      :pending="historicalPending"
      :error="historicalError"
      @apply="applyCalendarEpoch"
      @mission="selectHistoricalMission"
      @event="jumpToMissionEvent"
      @clear="clearHistoricalMission"
    />

    <!-- Bottom-Right Selected Body Inspector Card (Clean White Card) -->
    <div v-if="selectedBody && (!compactLayout || (!mobilePlannerOpen && !searchOpen))" class="inspector-card">
      <div class="insp-head">
        <div>
          <div class="insp-name">{{ selectedBody.zh }}</div>
          <div v-if="selectedBody.zh !== selectedBody.name" class="insp-en">{{ selectedBody.name }}</div>
        </div>
        <div class="insp-head-actions">
          <button
            class="insp-icon-btn"
            :class="{ active: isFavorite(selectedBody.id) }"
            :title="isFavorite(selectedBody.id) ? '取消收藏' : '收藏此天体'"
            @click="toggleFavorite(selectedBody.id)"
          >
            <q-icon :name="isFavorite(selectedBody.id) ? 'star' : 'star_border'" size="17px" />
          </button>
          <button
            class="insp-icon-btn like-btn"
            title="点赞这个天体（计入扫星榜）"
            @click="likeSelectedBody"
          >
            <q-icon name="thumb_up" size="15px" />
            <span v-if="selectedBodyLikes > 0">{{ selectedBodyLikes }}</span>
          </button>
          <button class="close-x" @click="selectedBody = null">
            <q-icon name="close" size="18px" />
          </button>
        </div>
      </div>
      <div class="insp-quick-actions" role="group" aria-label="天体快捷操作">
        <button type="button" class="btn-outline map-btn-compact" @click="mapRef?.flyToBody(selectedBody)">
          <q-icon name="my_location" size="16px" /> 快速聚焦
        </button>
        <button type="button" class="btn-outline map-btn-compact" :disabled="selectedBody.id === originId"
          @click="pickInspectorEndpoint('origin', selectedBody)">
          <q-icon name="trip_origin" size="16px" /> {{ selectedBody.id === originId ? '当前起点' : '设为起点' }}
        </button>
        <button v-if="canAddWaypoint" type="button" class="btn-outline map-btn-compact" :disabled="isLastRouteStop(selectedBody)"
          @click="pickInspectorEndpoint('waypoint', selectedBody)">
          <q-icon name="add_location_alt" size="16px" /> {{ waypoints.at(-1)?.bodyId === selectedBody.id ? '已添加途经点' : '添加途经点' }}
        </button>
        <button type="button" class="btn-primary map-btn-compact" :disabled="selectedBody.id === destId"
          @click="pickInspectorEndpoint('destination', selectedBody)">
          <q-icon name="flag" size="16px" /> {{ selectedBody.id === destId ? '当前终点' : '设为终点' }}
        </button>
      </div>
      <figure v-if="selectedBody.messier?.imageUrl" class="messier-observation">
        <img :src="selectedBody.messier.imageUrl" :alt="`M${selectedBody.messier.number} 的哈勃观测影像`" />
        <figcaption>
          <a :href="selectedBody.messier.sourceUrl" target="_blank" rel="noopener noreferrer">影像来源</a>
          · {{ selectedBody.messier.credit }}
        </figcaption>
      </figure>
      <div v-if="selectedBody.note" class="insp-note">{{ selectedBody.note }}</div>
      <div v-if="selectedMultipleSystem" class="q-mt-sm">
        <div class="text-caption">{{ selectedMultipleSystem.name }} · HYG 星表位置</div>
        <div class="insp-btns insp-btns--fiction">
          <button type="button" class="btn-outline map-btn-compact" @click="mapRef?.flyToMultipleStars(selectedMultipleSystem.members)">聚焦整个系统</button>
          <button v-for="member in selectedMultipleSystem.members" :key="member.id" type="button" class="btn-outline map-btn-compact"
            :disabled="member.id === selectedBody.id" @click="openSearchPlace(member)">{{ member.zh }}</button>
        </div>
      </div>
      <div v-if="selectedBody.fiction || selectedFictionReferences.length || relatedFictionBodies.length" class="q-mt-sm">
        <div v-if="selectedBody.fiction" class="text-caption">
          《{{ selectedBody.fiction.work }}》
          · <a :href="selectedBody.fiction.source" target="_blank" rel="noopener noreferrer">作品资料</a>
        </div>
        <div v-for="entry in selectedBody.fictionParameters" :key="entry.parameter" class="text-caption">
          <strong>{{ entry.parameter }}</strong> · {{ fictionParameterLabels[entry.level] }} · {{ entry.detail }}
          <a :href="entry.source" target="_blank" rel="noopener noreferrer">参数来源</a>
        </div>
        <div v-if="selectedBody.fiction" class="text-caption">
          {{ selectedBody.fiction.kind === 'system' ? '银河坐标按星图示意。' : '未标注来源的轨道与物理参数按星图模型近似。' }}
        </div>
        <div v-for="entry in visibleFictionReferences" :key="entry.id" class="q-mb-sm text-caption">
          <strong>{{ entry.zh }}</strong> · 《{{ entry.work }}》
          · <a :href="entry.source" target="_blank" rel="noopener noreferrer">设定来源</a>
          <div>{{ entry.note }}</div>
        </div>
        <button v-if="selectedFictionReferences.length > 2" type="button" class="insp-list-toggle" @click="showAllFictionRefs = !showAllFictionRefs">
          {{ showAllFictionRefs ? '收起设定条目' : `展开其余 ${selectedFictionReferences.length - 2} 条设定` }}
        </button>
        <div v-if="relatedFictionBodies.length" class="insp-btns insp-btns--fiction">
          <button v-for="body in visibleRelatedBodies" :key="body.id" type="button" class="btn-outline map-btn-compact"
            @click="openSearchPlace(body)">{{ body.zh }}</button>
        </div>
        <button v-if="relatedFictionBodies.length > 6" type="button" class="insp-list-toggle" @click="showAllRelatedBodies = !showAllRelatedBodies">
          {{ showAllRelatedBodies ? '收起关联天体' : `展开其余 ${relatedFictionBodies.length - 6} 个关联天体` }}
        </button>
      </div>
      <div class="insp-tags">
        <span>{{ selectedBody.messier?.type ?? categoryLabel(selectedBody.category) }}</span>
        <span>{{ bodyLocation(selectedBody) }}</span>
        <template v-if="selectedBody.fiction">
          <span v-if="selectedBody.orbit?.radiusKm || selectedBody.radiusKm">半径 {{ formatDistanceLy((selectedBody.orbit?.radiusKm ?? selectedBody.radiusKm ?? 0) / LY_IN_KM) }}</span>
          <span v-if="selectedBody.orbit">
            {{ selectedBody.orbit.fixed ? '距母体中心' : '轨道半长轴' }} {{ formatDistanceLy(selectedBody.orbit.aAU * AU_IN_LY) }}
          </span>
        </template>
        <span v-if="bodyMassLabel(selectedBody)">{{ bodyMassLabel(selectedBody) }}</span>
        <span v-if="selectedBody.massSource">{{ bodyMassSourceLabel(selectedBody.massSource) }}</span>
        <span v-if="selectedBody.spect">{{ selectedBody.spect }}</span>
        <span v-if="selectedBody.mag !== undefined">星等 {{ selectedBody.mag.toFixed(2) }}</span>
      </div>
      <div class="insp-coord">
        {{ currentFrameShortLabel }}: ({{ selectedFrameCoord[0] }}, {{ selectedFrameCoord[1] }}, {{ selectedFrameCoord[2] }})
      </div>
      <div class="insp-btns">
        <button class="btn-outline map-btn-compact" type="button" @click="cloudEditorOpen = true">在编辑器中复制</button>
        <button class="btn-outline map-btn-compact" @click="setAsCustomFrameOrigin(selectedBody)">设为原点</button>
      </div>

      <!-- Cloudflare D1 Community Comments & Check-In Section -->
      <button type="button" class="insp-comments-toggle" :aria-expanded="commentsExpanded" @click="commentsExpanded = !commentsExpanded">
        <span>
          <q-icon name="forum" size="14px" class="q-mr-xs" />
          星际打卡与评论 ({{ bodyCommentStats.count }})
          <template v-if="bodyCommentStats.count > 0">
            · ★ {{ bodyCommentStats.avgRating.toFixed(1) }}
          </template>
        </span>
        <q-icon :name="commentsExpanded ? 'expand_less' : 'expand_more'" size="17px" />
      </button>

      <div v-if="commentsExpanded" class="insp-comments-box">
        <div class="cm-compose">
          <div class="cm-compose-top">
            <input
              v-if="!communityAccount"
              v-model="commentAuthor"
              class="cm-input-author"
              placeholder="宇航员昵称 (可选)"
              maxlength="24"
            />
            <span v-else>{{ communityAccount.username }}</span>
            <div class="cm-stars" title="星际打卡评分">
              <button
                v-for="s in 5"
                :key="s"
                class="cm-star-btn"
                :class="{ on: s <= commentDraftRating }"
                @click="commentDraftRating = s"
              >
                ★
              </button>
            </div>
          </div>
          <div class="cm-compose-row">
            <input
              v-model="commentDraftText"
              class="cm-input-text"
              :placeholder="`在 ${selectedBody.zh} 留下打卡评论...`"
              maxlength="300"
              @keyup.enter="submitBodyComment"
            />
            <button
              class="btn-primary map-btn-compact"
              :disabled="commentSubmitting || !commentDraftText.trim()"
              @click="submitBodyComment"
            >
              {{ commentSubmitting ? '...' : '发布' }}
            </button>
          </div>
        </div>

        <div v-if="communityError" class="cm-empty" role="alert">{{ communityError }}</div>
        <div v-if="commentsLoading" class="cm-empty">正在加载 D1 评论...</div>
        <div v-else-if="bodyComments.length === 0 && !communityError" class="cm-empty">
          还没有人在此打卡，写下第一条星际留言吧！
        </div>
        <div v-else class="cm-list">
          <div v-for="c in bodyComments" :key="c.id" class="cm-item">
            <div class="cm-item-head">
              <strong>{{ c.author }}</strong>
              <span class="cm-item-stars">{{ '★'.repeat(c.rating) }}</span>
              <span v-if="c.ship_name" class="cm-item-ship">🚀 {{ c.ship_name }}</span>
              <button class="cm-like-btn" @click="upvoteComment(c)">
                <q-icon name="thumb_up_off_alt" size="12px" />
                <span>{{ c.likes }}</span>
              </button>
            </div>
            <div class="cm-item-body">{{ c.content }}</div>
          </div>
        </div>
      </div>
    </div>

    <!-- Map context menu shared by celestial bodies and spacecraft -->
    <button v-if="contextMenu?.touch" class="context-backdrop" aria-label="关闭地图菜单" @click="contextMenu = null" />
    <div
      v-if="contextMenu"
      ref="contextMenuElement"
      class="ksp-context-menu"
      :class="{ 'touch-menu': contextMenu.touch }"
      :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
      @click.stop
    >
      <div class="ctx-header">
        <div class="ctx-name">{{ contextMenu.body?.zh ?? (activeRoute?.historical ? activeRoute.title : activeRoute?.ship.zh) }}</div>
        <button v-if="contextMenu.touch" class="ctx-close" aria-label="关闭地图菜单" @click="contextMenu = null">
          <q-icon name="close" size="20px" />
        </button>
        <div class="ctx-sub">
          {{ contextMenu.body ? `${categoryLabel(contextMenu.body.category)} · ${formatDistanceLy(contextMenu.body.distLy)}` : '航天器' }}
        </div>
      </div>

      <template v-if="!contextMenu.body">
        <button class="ctx-item" @click="ctxFocusSpacecraft">
          <q-icon name="center_focus_strong" size="16px" color="primary" />
          <span>聚焦航天器</span>
        </button>
        <button v-if="isNavigating" class="ctx-item" @click="ctxCockpitView">
          <q-icon name="visibility" size="16px" color="primary" />
          <span>切换到第一人称</span>
        </button>
        <button class="ctx-item" @click="ctxShowRoute">
          <q-icon name="route" size="16px" color="primary" />
          <span>查看全程航迹</span>
        </button>
      </template>
      <template v-else>
        <button class="ctx-item" @click="ctxFocus">
          <q-icon name="center_focus_strong" size="16px" color="primary" />
          <span>聚焦视角 (飞往 1:1)</span>
        </button>
        <button class="ctx-item" @click="ctxSetDest">
          <q-icon name="flag" size="16px" color="red-6" />
          <span>设为目标 (终点)</span>
        </button>
        <button class="ctx-item" @click="ctxSetOrigin">
          <q-icon name="flight_takeoff" size="16px" color="green-7" />
          <span>设为出发地 (起点)</span>
        </button>
        <button v-if="canAddWaypoint" class="ctx-item" :disabled="isLastRouteStop(contextMenu.body)" @click="pickSearchEndpoint('waypoint', contextMenu.body)">
          <q-icon name="add_location_alt" size="16px" color="primary" />
          <span>{{ isLastRouteStop(contextMenu.body) ? '已在路线中' : '添加途经点' }}</span>
        </button>
        <button class="ctx-item" @click="ctxInspectOrbit">
          <q-icon name="track_changes" size="16px" color="grey-7" />
          <span>显示轨道与星体详情</span>
        </button>
        <button class="ctx-item" @click="ctxSetFrameOrigin">
          <q-icon name="my_location" size="16px" color="deep-purple-6" />
          <span>设为惯性坐标系原点 (0,0,0)</span>
        </button>
        <button class="ctx-item" @click="ctxToggleFavorite">
          <q-icon :name="isFavorite(contextMenu.body.id) ? 'star' : 'star_border'" size="16px" color="amber-8" />
          <span>{{ isFavorite(contextMenu.body.id) ? '取消收藏' : '收藏此天体' }}</span>
        </button>

        <template v-if="contextFrameShortcut">
          <div class="ctx-divider" />
          <button class="ctx-item" @click="ctxSwitchFrame(contextFrameShortcut.id)">
            <q-icon name="public" size="16px" color="indigo-6" />
            <span>切换至「{{ contextFrameShortcut.label }}」</span>
          </button>
        </template>
      </template>
    </div>

    <q-dialog v-model="layersOpen">
      <q-card class="layers-dialog" style="width: 380px">
        <q-card-section class="row items-center justify-between">
          <div class="text-h6">图层设置</div>
          <q-btn flat round dense icon="close" aria-label="关闭图层设置" v-close-popup />
        </q-card-section>
        <q-list separator>
          <q-item v-for="layer in layerOptions" :key="layer.key">
            <q-item-section>{{ layer.label }}</q-item-section>
            <q-item-section side>
              <q-toggle v-model="starMapStore[layer.key]" :aria-label="layer.label" color="primary" />
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </q-dialog>

    <HohmannWindowDialog v-model="hohmannWindowOpen" :route="hohmannWindowRoute" :epoch-ms="simEpochMs" @choose="applyCalendarEpoch" />

    <CatalogQueryDialog
      v-model="catalogOpen"
      :catalog="bodyCatalog"
      :loading="loadingStars"
      :category-label="categoryLabel"
      @select="openSearchPlace"
    />

    <q-dialog v-model="messierCatalogOpen">
      <q-card class="messier-catalog">
        <q-card-section class="row items-center justify-between">
          <h2>梅西耶目录</h2>
          <q-btn flat round dense icon="close" aria-label="关闭梅西耶目录" @click="messierCatalogOpen = false" />
        </q-card-section>
        <q-list separator>
          <q-item v-for="body in messierBodies" :key="body.id" clickable @click="openMessierBody(body)">
            <q-item-section avatar>
              <img v-if="body.messier?.imageUrl" class="messier-thumb" :src="body.messier.imageUrl" alt="" loading="lazy" />
              <q-icon v-else :name="body.category === 'galaxy' ? 'blur_circular' : 'stars'" size="24px" color="blue-grey-5" />
            </q-item-section>
            <q-item-section>
              <q-item-label>M{{ body.messier?.number }} · {{ body.zh.replace(/^M\d+\s*|\s*\(M\d+\)$/g, '') }}</q-item-label>
              <q-item-label caption>{{ body.messier?.type }} · {{ formatDistanceLy(body.distLy) }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </q-card>
    </q-dialog>

    <!-- Ship Selector Modal -->
    <ShipSelectorDialog
      v-model="shipDialogOpen"
      :ships="SHIP_ROSTER"
      :selected-ship-id="selectedShip.id"
      @select="onSelectShip"
    />

    <!-- Star Leaderboard, Favorites & Recent Check-ins Drawer (Cloudflare D1) -->
    <StarLeaderboardDialog
      v-model="leaderboardOpen"
      :all-bodies="allBodies"
      :favorite-ids="favoriteBodyIds"
      @fly-to="onLeaderboardFlyTo"
      @route-to="onLeaderboardRouteTo"
      @toggle-favorite="toggleFavorite"
    />
    <CloudCatalogDialog v-model="cloudEditorOpen" :username="communityAccount?.username" :source="cloudDraftSource"
      :route-source="currentCloudRoute" :wormholes="availableWormholes"
      :load-error="cloudLoadError" @login="cloudEditorOpen = false; accountOpen = true"
      @load="loadCloudEntry" @preview="previewCloudEntry" @remove="removeCloudEntry" />
    <CommunityAccountDialog v-model="accountOpen" v-model:account="communityAccount" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, toRaw, watch } from 'vue';
import { storeToRefs } from 'pinia';
import StarMap3D, { type CameraTelemetry } from '@/components/StarMap3D.vue';
import CatalogQueryDialog from '@/components/CatalogQueryDialog.vue';
import CloudCatalogDialog from '@/components/CloudCatalogDialog.vue';
import TimeWarpControl from '@/components/TimeWarpControl.vue';
import { CLOCK_RATES, NAVIGATION_RATES, stepRate } from '@/physics/timeRates';
import { CLOUD_BODY_TYPES, cloudBody, cloudWormhole, type CatalogDraft, type CloudEntry, type CloudSample } from '@/data/cloudCatalog';
import HohmannWindowDialog from '@/components/HohmannWindowDialog.vue';
import type { WindowRoute } from '@/planning/hohmannWindows';
import ShipSelectorDialog from '@/components/ShipSelectorDialog.vue';
import StarLeaderboardDialog from '@/components/StarLeaderboardDialog.vue';
import CommunityAccountDialog from '@/components/CommunityAccountDialog.vue';
import SimulationCalendar from '@/components/SimulationCalendar.vue';
import NonnegativeNumberInput from '@/components/NonnegativeNumberInput.vue';
import { buildEphemerisRoute, loadMissionCenters, loadMissionRoute, missionCenterPosition, type HistoricalMission, type MissionCenters, type MissionEvent } from '@/data/historicalMissions';
import type { computeNBodyManeuverRoute } from '@/planning/nbody';
import {
  fetchBodyComments,
  fetchBodyStat,
  fetchCloudEntry,
  hitBodyStat,
  likeBodyComment,
  postBodyComment,
  requestAccount,
  type BodyComment,
  type CommunityAccount,
} from '@/services/communityApi';
import { useStarMapStore } from '@/stores/starmap-store';
import type {
  BodyCategory,
  CelestialBody,
  HygStarRaw,
  ManeuverNodeSpec,
  ParkingOrientation,
  PropulsionMode,
  ReferenceFrameId,
  RoutePlan,
  Vec3,
  ShipSpec,
} from '@/types/astronomy';
import {
  AU_IN_LY,
  LY_IN_KM,
  createSolarSystemBodies,
  DEEP_SPACE_LANDMARKS,
  updateSolarBodiesAtMs,
  WORMHOLE_NETWORK,
} from '@/data/solarSystem';
import { buildExoplanetBodies, updateExoplanetBodiesAtMs } from '@/data/exoplanets';
import { SCIFI_LANDMARKS } from '@/data/scifiSystems';
import { createBodyCatalog } from '@/data/bodyCatalog';
import { MULTIPLE_STAR_NAMES } from '@/data/multipleStars';
import { FAMOUS_GALACTIC_STARS, generateMilkyWaySectorStars } from '@/data/galacticStars';
import { NEW_MESSIER_BODIES, withMessierMetadata } from '@/data/messier';
import { loadGalaxyCatalog } from '@/data/galaxies';
import { estimateStellarMassSolar } from '@/data/stellarParameters';
import { C_KM_S, computeShipDeltaVKmS, HAIL_MARY_CONSTANT_ACCEL, RELATIVITY_DEMO_SHIP, SHIP_ROSTER } from '@/data/ships';
import { REFERENCE_FRAMES, transformToFrame } from '@/physics/frames';
import {
  computeItinerary,
  MAX_HOHMANN_SPEED_FACTOR,
  warpFactorToSpeedC,
} from '@/planning/propulsion';
import { isRelativisticSublight, lorentzFactor, navigationPlaybackSeconds, sampleNavigationMetrics, sampleRouteAtProgress } from '@/physics/trajectory';
import {
  bvToHexColor,
  formatDeltaV,
  formatDistanceLy,
  formatDurationSec,
  formatSpeed,
} from '@/physics/format';

const mapRef = ref<InstanceType<typeof StarMap3D> | null>(null);

// Catalog State
const loadingStars = ref(true);
const hygStars = ref<CelestialBody[]>([]);
const solarBodies = ref<CelestialBody[]>(createSolarSystemBodies(new Date()));
const deepSpaceBodies = ref<CelestialBody[]>(
  [...DEEP_SPACE_LANDMARKS, ...SCIFI_LANDMARKS, ...NEW_MESSIER_BODIES].map(withMessierMetadata),
);
const exoplanetBodies = ref<CelestialBody[]>([]);
const galaxies = shallowRef<CelestialBody[]>([]);
const cloudEntries = shallowRef<CloudEntry[]>([]);
const cloudEditorOpen = ref(false);
const cloudLoadError = ref('');
let cloudLoadVersion = 0;
const cloudBodies = computed(() => cloudEntries.value.flatMap((entry) => {
  const body = cloudBody(entry);
  return body ? [body] : [];
}));
const availableWormholes = computed(() => [...WORMHOLE_NETWORK, ...cloudEntries.value.flatMap((entry) => {
  const link = cloudWormhole(entry);
  return link ? [link] : [];
})]);
let exoHostLookup = new Map<string, CelestialBody>();

const bodyCatalog = computed(() =>
  createBodyCatalog({
    solarBodies: solarBodies.value,
    exoplanets: [...exoplanetBodies.value, ...cloudBodies.value.filter((body) => body.orbit)],
    deepSpaceBodies: [...deepSpaceBodies.value, ...cloudBodies.value.filter((body) => !body.orbit)],
    stars: hygStars.value,
    galaxies: galaxies.value,
  }),
);
const allBodies = computed(() => bodyCatalog.value.bodies);
const bodiesById = computed(() => bodyCatalog.value.byId);
const messierCatalogOpen = ref(false);
const layersOpen = ref(false);
const catalogOpen = ref(false);
const layerOptions = [
  { key: 'showSolarModels', label: '太阳系天体' },
  { key: 'showStarField', label: '恒星点与银河系粒子' },
  { key: 'showGalaxyLayer', label: '河外星系' },
  { key: 'showObservationImages', label: '地图观测影像' },
  { key: 'showSkyBackground', label: '全天背景' },
  { key: 'showOrbits', label: '天体轨道' },
  { key: 'showGrid', label: '参考系网格' },
  { key: 'showWormholes', label: '科幻航道' },
  { key: 'showLabels', label: '天体标注' },
  { key: 'showRouteEndpoints', label: '起点和终点' },
] as const;
const messierBodies = computed(() =>
  allBodies.value.filter((body) => body.messier).sort((a, b) => a.messier!.number - b.messier!.number),
);

function openMessierBody(body: CelestialBody) {
  messierCatalogOpen.value = false;
  openSearchPlace(body);
}

// Pinia Store for all persisted settings, layers, ship & multi-node flight plan
const starMapStore = useStarMapStore();
starMapStore.$subscribe(() => {
  starMapStore.persist();
});

const {
  referenceFrame,
  customFrameOriginId,
  viewMode,
  starSizeScale,
  starBrightnessGain,
  planetScaleBoost,
  hdrEnabled,
  hdrBloomEnabled,
  hdrBloomStrength,
  showGrid,
  showWormholes,
  showOrbits,
  showLabels,
  showRouteEndpoints,
  showSolarModels,
  showStarField,
  showGalaxyLayer,
  showObservationImages,
  showSkyBackground,
  panelCollapsed,
  showDetails,
  originId,
  destId,
  waypoints,
  selectedShipId,
  propulsionMode,
  customAccelG,
  coastSpeedKmS,
  coastSpeedUnit,
  customWarp,
  customHyperClass,
  includeGravityWells,
  enableGravityAssist,
  hohmannSpeedFactor,
  originOrbitAltKm,
  originOrbitEcc,
  originBurnAnomalyDeg,
  targetCaptureMode,
  targetOrbitAltKm,
  targetOrbitEcc,
  depotRefuelMode,
  starshipPayloadTons,
  nbodyParkingAltKm,
  nbodyBurnPhaseDeg,
  nbodyHorizonDays,
  nbodyToleranceLog,
  nbodyStepLog,
  maneuverNodes,
  activeManeuverNodeId,
  simSpeed,
  voiceEnabled,
  relativisticView,
  cockpitView,
  timeWarpSecPerSec,
  favoriteBodyIds,
  commentAuthor,
} = storeToRefs(starMapStore);

const cameraTelemetry = ref<CameraTelemetry>({
  camDistLy: 18,
  visibleMeshes: 0,
  culledMeshes: 12,
  visibleStars: 0,
});

function onCameraTelemetry(data: CameraTelemetry) {
  cameraTelemetry.value = data;
}

const currentFrameInfo = computed(
  () => REFERENCE_FRAMES.find((f) => f.id === referenceFrame.value) ?? REFERENCE_FRAMES[0]!,
);
const customFrameOriginBody = computed(
  () => bodiesById.value.get(customFrameOriginId.value) ?? null,
);
const currentFrameShortLabel = computed(() => {
  if (referenceFrame.value === 'body_inertial' && customFrameOriginBody.value) {
    const shortName = customFrameOriginBody.value.zh.split(/[（(·/]/)[0]?.trim() || customFrameOriginBody.value.zh;
    return `${shortName}惯性`;
  }
  return currentFrameInfo.value.shortZh;
});

// Compact Reference Frame menu (4 quick Principia/Inertial pills + dropdown for all 8)
const frameMenuOpen = ref(false);
const displayPopoverOpen = ref(false);

function resetDisplaySliders() {
  starSizeScale.value = 1.0;
  starBrightnessGain.value = 1.0;
  planetScaleBoost.value = 1;
  hdrEnabled.value = true;
  hdrBloomEnabled.value = false;
  hdrBloomStrength.value = 0.55;
}
const primaryFrameIds: ReferenceFrameId[] = [
  'heliocentric_ecliptic',
  'geocentric_equatorial',
  'sun_earth_rotating',
  'earth_moon_rotating',
];
const primaryFrames = computed(() =>
  REFERENCE_FRAMES.filter((f) => primaryFrameIds.includes(f.id)),
);
const isSecondaryFrameActive = computed(() => !primaryFrameIds.includes(referenceFrame.value));

function selectFrame(id: ReferenceFrameId) {
  referenceFrame.value = id;
  frameMenuOpen.value = false;
}

// Live Simulation Clock & Time Warp (starts PAUSED by default so launch epoch stays exact!)
const simEpochMs = ref<number>(Date.now());
const navLaunchEpochMs = ref<number>(Date.now());
const timePaused = ref<boolean>(true);
const calendarOpen = ref(false);
const historicalMission = shallowRef<HistoricalMission | null>(null);
const isCloudMission = computed(() => /^(community-|preview-cloud$)/.test(historicalMission.value?.id ?? ''));
const historicalRoute = shallowRef<RoutePlan | null>(null);
const missionCenters = shallowRef<MissionCenters>({});
const historicalPending = ref(false);
const historicalError = ref('');
let missionRequest: AbortController | undefined;
const historicalProgress = computed(() => {
  const route = historicalRoute.value;
  if (!route?.launchEpochMs) return 0;
  return Math.max(0, Math.min(1, (simEpochMs.value - route.launchEpochMs) / (1000 * route.coordTimeSec)));
});
let simClockRaf = 0;

const navigationPaused = ref(false);
const playbackPaused = computed(() => isNavigating.value ? navigationPaused.value : timePaused.value);

function togglePlaybackPause() {
  if (!isNavigating.value) {
    timePaused.value = !timePaused.value;
  } else if (flightProgress.value >= 1) {
    replayNavigation();
  } else if (navigationPaused.value) {
    playNavigation();
  } else {
    pauseNavigation();
  }
}

function onTimeWarpKey(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.target instanceof Element && event.target.closest('input, textarea, select, [contenteditable], [role="dialog"]')) return;
  if (document.querySelector('.q-dialog[aria-modal="true"]')) return;
  const direction = event.code === 'Comma' ? -1 : event.code === 'Period' ? 1 : 0;
  if (!direction) return;
  event.preventDefault();
  if (isNavigating.value) simSpeed.value = stepRate(NAVIGATION_RATES, simSpeed.value, direction);
  else setTimeWarp(stepRate(CLOCK_RATES, timeWarpSecPerSec.value, direction));
}

const formattedSimDate = computed(() => {
  const d = new Date(simEpochMs.value);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
});

function setTimeWarp(secPerSec: number) {
  timeWarpSecPerSec.value = secPerSec;
  timePaused.value = false;
}

function resetSimTime() {
  clearHistoricalMission();
  applyCalendarEpoch(Date.now());
}

function setSimulationEpoch(epochMs: number) {
  simEpochMs.value = epochMs;
  updateSolarBodiesAtMs(solarBodies.value, simEpochMs.value);
  for (const id of Object.keys(missionCenters.value)) {
    const position = missionCenterPosition(missionCenters.value, id, epochMs);
    const body = position && solarBodies.value.find((entry) => entry.id === id);
    if (body && position) {
      const offset = position.map((coordinate, axis) => coordinate - body.posLy[axis]!) as Vec3;
      body.posLy = position;
      body.distLy = Math.hypot(...position);
      for (const satellite of solarBodies.value) {
        if (satellite.orbit?.parentId !== id || missionCenterPosition(missionCenters.value, satellite.id, epochMs)) continue;
        satellite.posLy = satellite.posLy.map((coordinate, axis) => coordinate + offset[axis]!) as Vec3;
        satellite.distLy = Math.hypot(...satellite.posLy);
      }
    }
  }
  updateExoplanetBodiesAtMs(exoplanetBodies.value, exoHostLookup, simEpochMs.value);
  if (cloudBodies.value.length) updateExoplanetBodiesAtMs(cloudBodies.value, bodiesById.value, epochMs);
}

function openCalendar() {
  timePaused.value = true;
  calendarOpen.value = true;
}

function applyCalendarEpoch(epochMs: number) {
  if (isNavigating.value) stopNavigation();
  timePaused.value = true;
  setSimulationEpoch(epochMs);
  planEpochMs.value = epochMs;
  calendarOpen.value = false;
}

async function selectHistoricalMission(mission: HistoricalMission) {
  const origin = solarBodies.value.find((body) => body.id === 'earth');
  const destination = solarBodies.value.find((body) => body.id === mission.destination);
  const ship = SHIP_ROSTER.find((entry) => entry.id === mission.shipId);
  if (!origin || !destination || !ship) return;
  missionRequest?.abort();
  const request = new AbortController();
  missionRequest = request;
  historicalPending.value = true;
  historicalError.value = '';
  try {
    const [{ route, events }, centers] = await Promise.all([
      loadMissionRoute(mission, origin, destination, ship, request.signal),
      loadMissionCenters(mission, request.signal),
    ]);
    if (request.signal.aborted) return;
    historicalMission.value = { ...mission, events };
    historicalRoute.value = route;
    missionCenters.value = centers;
    referenceFrame.value = 'heliocentric_ecliptic';
    applyCalendarEpoch(route.launchEpochMs!);
    await nextTick();
    mapRef.value?.focusCameraOnRoute();
  } catch (error) {
    if (!request.signal.aborted) historicalError.value = error instanceof Error ? error.message : '无法读取任务星历';
  } finally {
    if (missionRequest === request) historicalPending.value = false;
  }
}

function clearHistoricalMission() {
  missionRequest?.abort();
  historicalPending.value = false;
  historicalError.value = '';
  historicalMission.value = null;
  historicalRoute.value = null;
  missionCenters.value = {};
  setSimulationEpoch(simEpochMs.value);
}

async function showMissionOverview() {
  referenceFrame.value = 'heliocentric_ecliptic';
  await nextTick();
  mapRef.value?.focusCameraOnRoute();
}

async function showSaturnTour() {
  const arrival = Date.UTC(2004, 6, 1);
  if (simEpochMs.value < arrival) applyCalendarEpoch(arrival);
  customFrameOriginId.value = 'saturn';
  referenceFrame.value = 'body_inertial';
  await nextTick();
  const saturn = solarBodies.value.find((body) => body.id === 'saturn');
  if (saturn) mapRef.value?.focusHistoricalPosition(saturn.posLy, 0.04, saturn.id);
}

function jumpToMissionEvent(event: MissionEvent) {
  const route = historicalRoute.value;
  const start = route?.launchEpochMs;
  if (!route || start === undefined) return;
  const epoch = Math.min(start + route.coordTimeSec * 1000, Math.max(start, event.epochMs ?? Date.parse(`${event.date}T00:00:00Z`)));
  applyCalendarEpoch(epoch);
  if (historicalMission.value?.id === 'cassini' && epoch >= Date.UTC(2004, 6, 1)) {
    void showSaturnTour();
    return;
  }
  if (historicalMission.value?.id === 'cassini' && customFrameOriginId.value === 'saturn') {
    referenceFrame.value = 'heliocentric_ecliptic';
  }
  const sample = sampleRouteAtProgress(route, historicalProgress.value, start);
  mapRef.value?.focusHistoricalPosition(sample.posLy);
}

function seekHistoricalMission(event: Event) {
  const route = historicalRoute.value;
  if (!route?.launchEpochMs) return;
  const fraction = (event.target as HTMLInputElement).valueAsNumber / 100000;
  applyCalendarEpoch(route.launchEpochMs + fraction * route.coordTimeSec * 1000);
}

// Search State
const searchQuery = ref('');
const searchOpen = ref(false);
const searchFiltersOpen = ref(false);
const searchCategory = ref<BodyCategory | 'all'>('all');
const searchMaxDistance = ref('');
const searchTargetId = ref<string | null>(null);
const searchInput = ref<HTMLInputElement | null>(null);
type RoutePointKind = 'origin' | 'destination' | 'waypoint';
const pickingTarget = ref<RoutePointKind | null>(null);
const compactLayout = ref(false);
const mobilePlannerOpen = ref(false);
const mobileToolsOpen = ref(false);
const plannerCollapsed = computed(() => compactLayout.value ? !mobilePlannerOpen.value : panelCollapsed.value);
let compactQuery: MediaQueryList | undefined;

function updateCompactLayout() {
  compactLayout.value = compactQuery?.matches ?? false;
}

function togglePlanner() {
  if (compactLayout.value) {
    mobilePlannerOpen.value = !mobilePlannerOpen.value;
    mobileToolsOpen.value = false;
    displayPopoverOpen.value = false;
  } else {
    panelCollapsed.value = !panelCollapsed.value;
  }
}

function toggleMobileTools() {
  displayPopoverOpen.value = false;
  mobileToolsOpen.value = !mobileToolsOpen.value;
}

function focusSearchFor(target: RoutePointKind) {
  pickingTarget.value = target;
  if (compactLayout.value) mobilePlannerOpen.value = false;
  searchOpen.value = true;
  searchInput.value?.focus();
}

interface QuickScaleJump {
  id: string;
  label: string;
  distLy?: number;
  bodyId?: string;
  frame?: ReferenceFrameId;
}

const quickScaleJumps: QuickScaleJump[] = [
  { id: 'earth', label: '地球近轨', bodyId: 'earth', frame: 'geocentric_equatorial' },
  { id: 'solar', label: '太阳系', distLy: 0.00018, frame: 'heliocentric_ecliptic' },
  { id: 'kerbol', label: '坎巴拉星系', bodyId: 'kerbol', frame: 'heliocentric_ecliptic' },
  { id: 'trappist', label: 'TRAPPIST-1', bodyId: 'trappist-1', frame: 'heliocentric_ecliptic' },
  { id: 'nearby', label: '近邻恒星', distLy: 24, frame: 'heliocentric_ecliptic' },
  { id: 'galaxy', label: '银河系', distLy: 65_000, frame: 'galactocentric' },
  { id: 'local_group', label: '本星系群', distLy: 3_600_000, frame: 'galactocentric' },
  { id: 'extragalactic', label: '河外星系', distLy: 250_000_000, frame: 'galactocentric' },
];

function jumpToPresetScale(item: QuickScaleJump) {
  if (item.frame) referenceFrame.value = item.frame;
  if (item.bodyId) {
    const b = findBodyByKey(item.bodyId);
    if (b) {
      selectedBody.value = b;
      mapRef.value?.flyToBody(b);
      return;
    }
  }
  if (item.distLy !== undefined) {
    if (item.id === 'extragalactic' || item.id === 'local_group') {
      selectedBody.value = null;
      contextMenu.value = null;
    }
    mapRef.value?.jumpToDistanceLy(item.distLy, true);
  }
}

// Route & Ship State (synced with Pinia store IDs!)
const originBody = computed<CelestialBody | null>({
  get: () =>
    bodiesById.value.get(originId.value) ??
    solarBodies.value.find((b) => b.id === 'earth') ??
    solarBodies.value[0] ??
    null,
  set: (b) => {
    if (b) originId.value = b.id;
  },
});

const destBody = computed<CelestialBody | null>({
  get: () =>
    bodiesById.value.get(destId.value) ??
    solarBodies.value.find((b) => b.id === 'mars') ??
    null,
  set: (b) => {
    if (b) destId.value = b.id;
  },
});

const selectedBody = ref<CelestialBody | null>(null);
const cloudDraftSource = computed<CatalogDraft | null>(() => {
  const body = selectedBody.value;
  if (body) {
    const category = CLOUD_BODY_TYPES.find(({ value }) => value === body.category)?.value ??
      (body.orbit ? 'scifi_planet' : 'exoplanet_host');
    return {
      kind: 'body', title: body.zh, note: body.note ?? '', category, posLy: [...body.posLy],
      color: body.color, aliases: [...body.aliases ?? []], ...(body.orbit && { orbit: { ...body.orbit } }),
    };
  }
  return currentCloudRoute();
});

function currentCloudRoute(): CatalogDraft | null {
  if (historicalRoute.value) {
    const route = historicalRoute.value;
    const samples: CloudSample[] = [];
    const spacing = Math.max(1, Math.ceil(route.pointsLy.length / 600));
    for (const [index, point] of route.pointsLy.entries()) {
      if (index % spacing !== 0 && index !== route.pointsLy.length - 1) continue;
      const [vx, vy, vz] = route.pointVelocitiesKmS?.[index] ?? [0, 0, 0];
      samples.push([route.pointTimesSec[index]!, point[0] * LY_IN_KM, point[1] * LY_IN_KM, point[2] * LY_IN_KM, vx, vy, vz]);
    }
    return { kind: 'ephemeris', title: route.title, note: route.subtitle, samples,
      fromId: route.origin.id, toId: route.destination.id, startEpochMs: route.launchEpochMs ?? simEpochMs.value };
  }
  if (!originBody.value || !destBody.value) return null;
  const query = new URLSearchParams(buildShareUrl().split('?').at(-1));
  query.set('wells', includeGravityWells.value ? '1' : '0');
  query.set('assist', enableGravityAssist.value ? '1' : '0');
  query.set('view', viewMode.value);
  if (propulsionMode.value === 'hohmann') {
    query.set('spd', String(hohmannSpeedFactor.value));
    query.set('oalt', String(originOrbitAltKm.value));
    query.set('oecc', String(originOrbitEcc.value));
    query.set('onu', String(originBurnAnomalyDeg.value));
    query.set('cap', targetCaptureMode.value);
    query.set('talt', String(targetOrbitAltKm.value));
    query.set('tecc', String(targetOrbitEcc.value));
  }
  return { kind: 'route', title: `${originBody.value.zh} → ${destBody.value.zh}`, note: '',
    query: query.toString(), startEpochMs: planEpochMs.value,
    ...(propulsionMode.value === 'nbody_maneuver' && { nbody: {
      parkingAltKm: nbodyParkingAltKm.value, burnPhaseDeg: nbodyBurnPhaseDeg.value,
      horizonDays: nbodyHorizonDays.value, toleranceLog: nbodyToleranceLog.value, stepLog: nbodyStepLog.value,
      nodes: maneuverNodes.value.map(({ label, tDays, progradeKmS, normalKmS, radialKmS }) =>
        ({ label, tDays, progradeKmS, normalKmS, radialKmS })),
    } }),
  };
}

function removeCloudEntry(id: string) {
  cloudEntries.value = cloudEntries.value.filter((entry) => entry.id !== id);
  if (selectedBody.value?.id === id) selectedBody.value = null;
  if (historicalMission.value?.id === id) clearHistoricalMission();
}

async function loadCloudEntry(entry: CloudEntry) {
  const version = ++cloudLoadVersion;
  cloudLoadError.value = '';
  const staged = new Map<string, CloudEntry>();
  const visiting = new Set<string>();
  const previouslyLoaded = new Map(cloudEntries.value.map((item) => [item.id, item]));
  async function loadDependencies(item: CloudEntry) {
    if (visiting.has(item.id) || visiting.size >= 16) throw new Error('天体母体关系形成循环或嵌套过深');
    if (staged.has(item.id)) return;
    visiting.add(item.id);
    const { draft } = item;
    let dependencies: string[];
    if (draft.kind === 'body') dependencies = draft.orbit ? [draft.orbit.parentId] : [];
    else if (draft.kind === 'route') {
      const params = new URLSearchParams(draft.query);
      dependencies = [...params.getAll('from'), ...params.getAll('via'), ...params.getAll('to'), ...params.getAll('forig')];
    } else dependencies = [draft.fromId, draft.toId];
    for (const id of dependencies) {
      if (id.startsWith('community-')) {
        const bodyEntry = previouslyLoaded.get(id) ?? await fetchCloudEntry(id);
        if (bodyEntry.draft.kind !== 'body') throw new Error(`引用的条目不是天体 ${id}`);
        await loadDependencies(bodyEntry);
      } else if (!bodiesById.value.has(id)) {
        throw new Error(`找不到天体 ${id}`);
      }
    }
    visiting.delete(item.id);
    if (draft.kind === 'wormhole' || draft.kind === 'hyperlane') {
      const fromId = bodiesById.value.get(draft.fromId)?.id ?? draft.fromId;
      const toId = bodiesById.value.get(draft.toId)?.id ?? draft.toId;
      if (fromId === toId) throw new Error('航道两端需要不同天体');
      staged.set(item.id, { ...item, draft: { ...draft, fromId, toId } });
    } else if (draft.kind === 'body') staged.set(item.id, item);
  }
  try {
    await loadDependencies(entry);
    if (version !== cloudLoadVersion) return;
    cloudEntries.value = [...cloudEntries.value.filter((item) => item.id !== 'preview-cloud' && !staged.has(item.id)), ...staged.values()];
    updateExoplanetBodiesAtMs(cloudBodies.value, bodiesById.value, simEpochMs.value);
    const { draft } = entry;
    if (draft.kind === 'body') {
      const body = bodiesById.value.get(entry.id);
      if (body) openSearchPlace(body);
    } else if (draft.kind === 'wormhole' || draft.kind === 'hyperlane') {
      if (isNavigating.value) stopNavigation();
      clearHistoricalMission();
      waypoints.value = [];
      showWormholes.value = true;
      setAsOrigin(bodiesById.value.get(draft.fromId)!);
      setAsDest(bodiesById.value.get(draft.toId)!);
      propulsionMode.value = 'wormhole';
    } else if (draft.kind === 'route') {
      if (isNavigating.value) stopNavigation();
      clearHistoricalMission();
      applyCalendarEpoch(draft.startEpochMs);
      applyRouteFromUrl(draft.query);
      if (draft.nbody) {
        const settings = draft.nbody;
        nbodyParkingAltKm.value = settings.parkingAltKm;
        nbodyBurnPhaseDeg.value = settings.burnPhaseDeg;
        nbodyHorizonDays.value = settings.horizonDays;
        nbodyToleranceLog.value = settings.toleranceLog;
        nbodyStepLog.value = settings.stepLog;
        maneuverNodes.value = settings.nodes.map((node) => ({ ...node, id: `mn-${nextNodeUid++}` }));
        activeManeuverNodeId.value = maneuverNodes.value[0]?.id ?? '';
      }
    } else {
      const origin = bodiesById.value.get(draft.fromId)!;
      const destination = bodiesById.value.get(draft.toId)!;
      const mission = {
        id: entry.id, name: draft.title, summary: draft.note, destination: destination.id,
        shipId: selectedShip.value.id, events: [],
      };
      if (isNavigating.value) stopNavigation();
      clearHistoricalMission();
      historicalMission.value = mission;
      historicalRoute.value = buildEphemerisRoute(mission, origin, destination, selectedShip.value, draft);
      referenceFrame.value = 'heliocentric_ecliptic';
      applyCalendarEpoch(draft.startEpochMs);
    }
    cloudEditorOpen.value = false;
    if (draft.kind !== 'body') {
      await nextTick();
      mapRef.value?.focusCameraOnRoute();
    }
  } catch (error) {
    if (version === cloudLoadVersion) cloudLoadError.value = error instanceof Error ? error.message : '无法载入条目';
  }
}

async function previewCloudEntry(draft: CatalogDraft) {
  await loadCloudEntry({ id: 'preview-cloud', author: communityAccount.value?.username ?? '', mine: false, updatedAt: Date.now(), draft });
}
const selectedFictionReferences = computed(() =>
  bodyCatalog.value.fictionByBody.get(selectedBody.value?.id ?? '') ?? [],
);
const selectedMultipleSystem = computed(() => bodyCatalog.value.multipleStarSystems.get(selectedBody.value?.id ?? ''));
const relatedFictionBodies = computed(() => {
  const body = selectedBody.value;
  if (!body) return [];
  const links: Readonly<Record<string, string>> = {
    'm78-nebula': 'm78-ultra-system',
    'm78-ultra-system': 'm78-nebula',
  };
  const parentId = body.fiction || selectedFictionReferences.value.some((entry) => entry.kind === 'world')
    ? body.orbit?.parentId : undefined;
  const related = [parentId, links[body.id]].flatMap((id) => {
    const match = id && bodiesById.value.get(id);
    return match ? [match] : [];
  });
  return [...related, ...[...exoplanetBodies.value, ...solarBodies.value].filter((world) =>
    world.orbit?.parentId === body.id && (world.fiction || bodyCatalog.value.fictionByBody.has(world.id)),
  )];
});
const showAllFictionRefs = ref(false);
const showAllRelatedBodies = ref(false);
const visibleFictionReferences = computed(() =>
  showAllFictionRefs.value ? selectedFictionReferences.value : selectedFictionReferences.value.slice(0, 2),
);
const visibleRelatedBodies = computed(() =>
  showAllRelatedBodies.value ? relatedFictionBodies.value : relatedFictionBodies.value.slice(0, 6),
);
watch(() => selectedBody.value?.id, () => {
  showAllFictionRefs.value = false;
  showAllRelatedBodies.value = false;
});

const selectedShip = computed<ShipSpec>({
  get: () => SHIP_ROSTER.find((s) => s.id === selectedShipId.value) ?? SHIP_ROSTER[0]!,
  set: (s) => {
    selectedShipId.value = s.id;
  },
});
const shipDialogOpen = ref(false);
const leaderboardOpen = ref(false);
const accountOpen = ref(false);
const communityAccount = ref<CommunityAccount | null>(null);
const communityError = ref('');
const commentsExpanded = ref(false);
const commentsLoading = ref(false);
const commentSubmitting = ref(false);
const commentDraftText = ref('');
const commentDraftRating = ref(5);
const bodyComments = ref<BodyComment[]>([]);
const bodyCommentStats = ref({ count: 0, avgRating: 0 });
const selectedBodyLikes = ref(0);

let nextNodeUid = 10;

const activeManeuverNode = computed(
  () => maneuverNodes.value.find((n) => n.id === activeManeuverNodeId.value) ?? maneuverNodes.value[0] ?? null,
);
const orderedManeuverNodes = computed(() => [...maneuverNodes.value].sort((a, b) => a.tDays - b.tDays));
const nbodyMaxStepSec = computed(() => Math.min(604800, 10 ** nbodyStepLog.value));

function adjustManeuverNode(id: string, axis: 'progradeKmS' | 'normalKmS' | 'radialKmS', amount: number) {
  const node = maneuverNodes.value.find((entry) => entry.id === id);
  if (!node) return;
  const min = axis === 'progradeKmS' ? -6 : -5;
  const max = axis === 'progradeKmS' ? 12 : 5;
  node[axis] = Math.min(max, Math.max(min, Math.round((node[axis] + amount) * 1000) / 1000));
}

function addManeuverNodeAtDays(tDaysArg?: number) {
  const id = `mn-${nextNodeUid++}`;
  const defaultT =
    tDaysArg !== undefined
      ? Math.max(0, Math.min(nbodyHorizonDays.value, tDaysArg))
      : Math.min(nbodyHorizonDays.value, Math.round(nbodyHorizonDays.value * 0.4 * 10) / 10);
  const newNode: ManeuverNodeSpec = {
    id,
    label: `机动`,
    tDays: defaultT,
    progradeKmS: 0,
    normalKmS: 0,
    radialKmS: 0,
  };
  maneuverNodes.value.push(newNode);
  activeManeuverNodeId.value = id;
}

function zeroActiveNode() {
  if (!activeManeuverNode.value) return;
  activeManeuverNode.value.progradeKmS = 0;
  activeManeuverNode.value.normalKmS = 0;
  activeManeuverNode.value.radialKmS = 0;
}

function removeActiveNode() {
  if (maneuverNodes.value.length <= 1) return;
  maneuverNodes.value = maneuverNodes.value.filter((n) => n.id !== activeManeuverNodeId.value);
  activeManeuverNodeId.value = maneuverNodes.value[0]!.id;
}

function applyNBodyExperiment(kind: 'lunar' | 'mars' | 'jupiter') {
  planEpochMs.value = simEpochMs.value;
  const earth = findBodyByKey('earth');
  if (earth) originBody.value = earth;

  if (kind === 'lunar') {
    const moon = findBodyByKey('moon');
    if (moon) destBody.value = moon;
    nbodyParkingAltKm.value = 400;
    nbodyHorizonDays.value = 14;
    maneuverNodes.value = [
      { id: 'mn-l1', label: 'TLI 离轨', tDays: 0, progradeKmS: 3.12, normalKmS: 0, radialKmS: 0 },
      { id: 'mn-l2', label: 'LOI 捕获', tDays: 4.6, progradeKmS: -0.82, normalKmS: 0, radialKmS: 0 },
    ];
    activeManeuverNodeId.value = 'mn-l1';
    referenceFrame.value = 'earth_moon_rotating';
    setTimeout(() => mapRef.value?.jumpToDistanceLy(0.00000012, false), 60);
  } else if (kind === 'mars') {
    const mars = findBodyByKey('mars');
    if (mars) destBody.value = mars;
    nbodyParkingAltKm.value = 400;
    nbodyHorizonDays.value = 365;
    maneuverNodes.value = [
      { id: 'mn-m1', label: 'TMI 注入', tDays: 0, progradeKmS: 3.68, normalKmS: 0, radialKmS: 0 },
      { id: 'mn-m2', label: '中途修正', tDays: 120, progradeKmS: 0.15, normalKmS: 0.1, radialKmS: 0 },
      { id: 'mn-m3', label: 'MOI 捕获', tDays: 258, progradeKmS: -1.65, normalKmS: 0, radialKmS: 0 },
    ];
    activeManeuverNodeId.value = 'mn-m1';
    referenceFrame.value = 'heliocentric_ecliptic';
    setTimeout(() => mapRef.value?.jumpToDistanceLy(0.000045, true), 60);
  } else if (kind === 'jupiter') {
    const jupiter = findBodyByKey('jupiter');
    if (jupiter) destBody.value = jupiter;
    nbodyParkingAltKm.value = 400;
    nbodyHorizonDays.value = 900;
    maneuverNodes.value = [
      { id: 'mn-j1', label: '高能注入', tDays: 0, progradeKmS: 6.3, normalKmS: 0, radialKmS: 0 },
      { id: 'mn-j2', label: '深空修正', tDays: 320, progradeKmS: 0.25, normalKmS: 0, radialKmS: 0.1 },
    ];
    activeManeuverNodeId.value = 'mn-j1';
    referenceFrame.value = 'heliocentric_ecliptic';
    setTimeout(() => mapRef.value?.jumpToDistanceLy(0.00012, true), 60);
  }
}

const propulsionModes: Array<{ id: PropulsionMode; label: string }> = [
  { id: 'hohmann', label: '霍曼' },
  { id: 'nbody_maneuver', label: '变轨N体' },
  { id: 'constant_accel', label: '恒加速' },
  { id: 'accel_coast_decel', label: '三段巡航' },
  { id: 'warp', label: '曲速' },
  { id: 'hyperspace', label: '超空间' },
  { id: 'wormhole', label: '科幻航道' },
];

const displayCoastSpeed = computed({
  get: () => coastSpeedUnit.value === 'c'
    ? Number((coastSpeedKmS.value / C_KM_S).toPrecision(15))
    : Number(coastSpeedKmS.value.toPrecision(15)),
  set: (speed: number) => {
    coastSpeedKmS.value = coastSpeedUnit.value === 'c' ? speed * C_KM_S : speed;
  },
});

const shipAvailableDv = computed(() =>
  computeShipDeltaVKmS(
    selectedShip.value,
    depotRefuelMode.value,
    selectedShip.value.orbitalDepot ? starshipPayloadTons.value : undefined,
  ),
);
const waypointRefuelAvailable = computed(() =>
  !selectedShip.value.kickStage &&
  (!selectedShip.value.orbitalDepot || depotRefuelMode.value !== 'heeo_depot'),
);
const resolvedWaypoints = computed(() => {
  if (waypoints.value.length === 0) return [];
  const byId = bodiesById.value;
  return waypoints.value.flatMap((stop, index) => {
    const body = byId.get(stop.bodyId);
    return body ? [{ ...stop, body, index }] : [];
  });
});
const waypointBodies = computed(() => resolvedWaypoints.value.map((stop) => stop.body));
const waypointFuelOptions = computed(() => ({
  waypointRefuelTons: resolvedWaypoints.value.map((stop) => waypointRefuelAvailable.value ? stop.refuelTons : 0),
  refuelPayloadTons: selectedShip.value.orbitalDepot ? starshipPayloadTons.value : 0,
}));

function moveWaypoint(index: number, offset: -1 | 1) {
  const from = resolvedWaypoints.value[index]?.index;
  const to = resolvedWaypoints.value[index + offset]?.index;
  if (from === undefined || to === undefined) return;
  const stops = [...waypoints.value];
  [stops[from], stops[to]] = [stops[to]!, stops[from]!];
  waypoints.value = stops;
}

function removeWaypoint(index: number) {
  waypoints.value = waypoints.value.filter((_, current) => current !== index);
}

// Always anchor planning launch epoch to current bottom clock time (simEpochMs),
// and freeze to frozenNavRoute ONLY while actively flying!
const planEpochMs = ref<number>(Date.now());
const frozenNavRoute = ref<RoutePlan | null>(null);
const parkingOrientations = reactive({
  departure: { manual: false, angles: [0, 0, 0, 0] as ParkingOrientation },
  arrival: { manual: false, angles: [0, 0, 0, 0] as ParkingOrientation },
});
const parkingAngleLabels = ['倾角 i（°）', '升交点经度 Ω（°）', '近心点幅角 ω（°）', '真近点角 ν（°）'] as const;
function setParkingAngle(angles: ParkingOrientation, index: number, value: string | number | null) {
  const angle = Number(value);
  if (value !== '' && value !== null && Number.isFinite(angle)) angles[index] = Math.min(index === 0 ? 180 : 360, Math.max(0, angle));
}
const nbodyRoute = shallowRef<RoutePlan | null>(null);
const nbodyPending = ref(false);
const nbodyError = ref('');

watch(
  () => {
    if (propulsionMode.value !== 'nbody_maneuver' || !originBody.value || !destBody.value) return null;
    return JSON.stringify([toRaw(originBody.value), toRaw(destBody.value), toRaw(selectedShip.value), {
      parkingAltKm: nbodyParkingAltKm.value,
      burnPhaseDeg: nbodyBurnPhaseDeg.value,
      ...(parkingOrientations.departure.manual && { parkingEcc: originOrbitEcc.value, departureOrientation: parkingOrientations.departure.angles }),
      horizonDays: nbodyHorizonDays.value,
      positionToleranceM: 10 ** nbodyToleranceLog.value,
      maxStepSec: nbodyMaxStepSec.value,
      launchEpochMs: planEpochMs.value,
      shipDeltaVOverrideKmS: shipAvailableDv.value,
      nodes: maneuverNodes.value,
    }]);
  },
  (request, previous, onCleanup) => {
    nbodyPending.value = request !== null;
    nbodyError.value = '';
    if (!request) {
      nbodyRoute.value = null;
      return;
    }
    const args = JSON.parse(request) as Parameters<typeof computeNBodyManeuverRoute>;
    if (previous && (nbodyRoute.value?.origin.id !== args[0].id || nbodyRoute.value?.destination.id !== args[1].id)) {
      nbodyRoute.value = null;
    }
    let worker: Worker | undefined;
    const fail = () => {
      nbodyPending.value = false;
      nbodyRoute.value = null;
      nbodyError.value = '多体推演失败，请调整设置后重试。';
      worker?.terminate();
    };
    const timer = setTimeout(() => {
      try {
        worker = new Worker(new URL('../../planning/nbody.worker.ts', import.meta.url), { type: 'module' });
        worker.onmessage = ({ data }: MessageEvent<RoutePlan | { error: string }>) => {
          if ('error' in data) {
            fail();
            return;
          }
          nbodyRoute.value = { ...data, launchEpochMs: args[3].launchEpochMs };
          nbodyPending.value = false;
          worker?.terminate();
        };
        worker.onerror = fail;
        worker.postMessage(args);
      } catch {
        fail();
      }
    }, 90);
    onCleanup(() => {
      clearTimeout(timer);
      worker?.terminate();
    });
  },
  { immediate: true },
);

const hohmannWindowOpen = ref(false);
const departureParkingScale = computed(() => originBody.value?.fiction?.work === '星际拓荒' ? originBody.value.orbit?.parkingAltKm : undefined);
const arrivalParkingScale = computed(() => destBody.value?.fiction?.work === '星际拓荒' ? destBody.value.orbit?.parkingAltKm : undefined);

function parkingAltitudeForScale(altitude: number, compactDefault?: number) {
  if (compactDefault) return altitude <= compactDefault * 1.4 ? altitude : compactDefault;
  return altitude;
}

const departureParkingAltitude = computed({
  get: () => parkingAltitudeForScale(originOrbitAltKm.value, departureParkingScale.value),
  set: (value: number) => { originOrbitAltKm.value = value; },
});
const arrivalParkingAltitude = computed({
  get: () => parkingAltitudeForScale(targetOrbitAltKm.value, arrivalParkingScale.value),
  set: (value: number) => { targetOrbitAltKm.value = value; },
});

const transferOptions = computed(() => ({
  ...waypointFuelOptions.value,
  includeGravityWells: includeGravityWells.value,
  enableGravityAssist: enableGravityAssist.value,
  hohmannSpeedFactor: hohmannSpeedFactor.value,
  originOrbitAltKm: departureParkingAltitude.value,
  originOrbitEcc: originOrbitEcc.value,
  originBurnAnomalyDeg: originBurnAnomalyDeg.value,
  targetCaptureMode: targetCaptureMode.value,
  targetOrbitAltKm: arrivalParkingAltitude.value,
  targetOrbitEcc: targetOrbitEcc.value,
  ...(parkingOrientations.departure.manual && { departureOrientation: [...parkingOrientations.departure.angles] as ParkingOrientation }),
  ...(parkingOrientations.arrival.manual && { arrivalOrientation: [...parkingOrientations.arrival.angles] as ParkingOrientation }),
  shipDeltaVOverrideKmS: shipAvailableDv.value,
}));
const hohmannWindowRoute = computed<WindowRoute | null>(() => {
  const origin = originBody.value;
  const destination = destBody.value;
  if (!origin || !destination) return null;
  const stops: WindowRoute['stops'] = [origin, ...waypointBodies.value, destination];
  if (stops.some((body, index) => body.id === stops[index - 1]?.id)) return null;
  const ephemerisBodies = new Map(solarBodies.value.map((body) => [body.id, body]));
  for (const stop of stops) {
    let body: CelestialBody | undefined = stop;
    while (body && !ephemerisBodies.has(body.id)) {
      ephemerisBodies.set(body.id, body);
      body = body.orbit ? bodiesById.value.get(body.orbit.parentId) : undefined;
    }
  }
  return { stops, ship: selectedShip.value, ephemerisBodies: [...ephemerisBodies.values()],
    options: { ...transferOptions.value, ephemerisReferenceMs: simEpochMs.value } };
});

const activeRoute = computed<RoutePlan | null>(() => {
  if (historicalRoute.value) return historicalRoute.value;
  if (isNavigating.value && frozenNavRoute.value) {
    return frozenNavRoute.value;
  }
  if (propulsionMode.value === 'nbody_maneuver') return nbodyRoute.value;
  if (!originBody.value || !destBody.value ||
      (originBody.value.id === destBody.value.id && !waypointBodies.value.some((body) => body.id !== originBody.value?.id))) {
    return null;
  }
  return computeItinerary(
    propulsionMode.value,
    [originBody.value, ...waypointBodies.value, destBody.value],
    selectedShip.value,
    allBodies.value,
    availableWormholes.value,
    {
      ...transferOptions.value,
      accelG: customAccelG.value,
      coastSpeedKmS: coastSpeedKmS.value,
      warpFactor: customWarp.value,
      hyperdriveClass: customHyperClass.value,
      launchEpochMs: planEpochMs.value,
      ephemerisReferenceMs: simEpochMs.value,
      nbodyParams: {
        parkingAltKm: nbodyParkingAltKm.value,
        burnPhaseDeg: nbodyBurnPhaseDeg.value,
        nodes: maneuverNodes.value,
        horizonDays: nbodyHorizonDays.value,
      },
    },
  );
});

// Active Navigation Simulation State
const isNavigating = ref(false);
const followShipNav = ref(false);
const shareCopied = ref(false);
let shareCopiedTimer: ReturnType<typeof setTimeout> | null = null;
const sublightBurnMass = computed(
  () =>
    new Map(
      activeRoute.value?.sublightMass?.burns.map(
        (burn) => [burn.stepIndex, burn.minimumPropellantTons] as const,
      ),
    ),
);
const massNumberFormat = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 2 });
function formatMassTons(tons: number): string {
  if (tons > 0 && tons < 0.01) return `${massNumberFormat.format(tons * 1000)} kg`;
  return `${massNumberFormat.format(tons)} t`;
}

const flightProgress = ref(0);
let navTimer: number | null = null;
let lastSpokenStepIdx = -1;

const orbitPreviews = computed(() => {
  const route = activeRoute.value;
  if (!route?.pointsLy.length) return [];
  return [...(route.encounterOrbits ?? []), ...(route.patchedConics?.arrival ? [route.patchedConics.arrival] : [])];
});

const currentNavStepIdx = computed(() => {
  const route = activeRoute.value;
  if (!route || route.steps.length === 0) return 0;
  const useStepTimes = route.mode === 'hohmann' || route.mode === 'accel_coast_decel' || route.mode === 'constant_accel';
  if (useStepTimes) {
    const elapsed = flightProgress.value * route.coordTimeSec;
    let phaseEnd = 0;
    const index = route.steps.findIndex((step) => {
      phaseEnd += step.coordTimeSec;
      return elapsed < phaseEnd;
    });
    return index < 0 ? route.steps.length - 1 : index;
  }
  if (route.legs?.length) {
    const elapsed = flightProgress.value * route.coordTimeSec;
    const leg = route.legs.find((entry) => elapsed < entry.endSec) ?? route.legs.at(-1)!;
    const fraction = (elapsed - leg.startSec) / (leg.endSec - leg.startSec);
    return leg.firstStep + Math.min(leg.stepCount - 1, Math.floor(fraction * leg.stepCount));
  }
  return Math.min(route.steps.length - 1, Math.floor(flightProgress.value * route.steps.length));
});

const currentNavStep = computed(() => activeRoute.value?.steps[currentNavStepIdx.value] ?? null);

const currentNavStepIcon = computed(() => {
  const k = currentNavStep.value?.kind;
  if (k === 'flip') return 'sync';
  if (k === 'warp') return 'bolt';
  if (k === 'hyperspace') return 'auto_awesome';
  if (k === 'wormhole') return 'hub';
  if (k === 'coast') return 'trending_flat';
  return 'rocket_launch';
});

const liveNavSample = computed(() => {
  if (!isNavigating.value || !activeRoute.value) return null;
  return sampleRouteAtProgress(activeRoute.value, flightProgress.value, navLaunchEpochMs.value);
});
const liveNavMetrics = computed(() => {
  const route = activeRoute.value;
  const sample = liveNavSample.value;
  return route && sample ? sampleNavigationMetrics(route, sample) : null;
});

const liveSpeedBeta = computed(() => liveNavSample.value?.speedBeta ?? 0);

const liveSpeedKmS = computed(() => liveNavSample.value?.speedKmS ?? 0);

const liveGamma = computed(() => {
  const route = activeRoute.value;
  return route && isRelativisticSublight(route) ? lorentzFactor(liveSpeedBeta.value) : 1;
});

function speakZh(text: string) {
  if (!voiceEnabled.value || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 1.05;
    window.speechSynthesis.speak(utter);
  } catch {
    // Ignore speech synthesis errors
  }
}

function startNavigation() {
  const lockedRoute = activeRoute.value;
  if (!originBody.value || !destBody.value || !lockedRoute) return;
  if (propulsionMode.value === 'nbody_maneuver' && nbodyPending.value) return;
  navLaunchEpochMs.value = lockedRoute.launchEpochMs ?? planEpochMs.value;
  planEpochMs.value = navLaunchEpochMs.value;
  if (!lockedRoute || lockedRoute.pointsLy.length < 2 || !Number.isFinite(lockedRoute.coordTimeSec) || lockedRoute.coordTimeSec <= 0) return;
  frozenNavRoute.value = lockedRoute;
  isNavigating.value = true;
  setNavigationProgress(0);
  lastSpokenStepIdx = -1;
  cockpitView.value = viewMode.value === '3d' && lockedRoute.peakBeta > 0.05;
  // Record destination popularity hit to Cloudflare D1 leaderboard
  void hitBodyStat({
    bodyId: lockedRoute.destination.id,
    bodyName: lockedRoute.destination.zh,
    category: lockedRoute.destination.category,
    kind: 'nav',
  });
  if (!cockpitView.value) {
    void nextTick(() => mapRef.value?.focusCameraOnRoute(followShipNav.value ? 0.6 : 1.0));
  }
  speakZh(`导航开始，前往 ${lockedRoute.destination.zh}。`);
  playNavigation();
}

function setNavigationProgress(progress: number) {
  const route = frozenNavRoute.value;
  if (!route || !Number.isFinite(progress)) return;
  flightProgress.value = Math.max(0, Math.min(1, progress));
  setSimulationEpoch(navLaunchEpochMs.value + flightProgress.value * route.coordTimeSec * 1000);
}

function pauseNavigation() {
  navigationPaused.value = true;
  if (navTimer !== null) cancelAnimationFrame(navTimer);
  navTimer = null;
}

function seekNavigation(event: Event) {
  pauseNavigation();
  setNavigationProgress((event.target as HTMLInputElement).valueAsNumber / 100000);
  lastSpokenStepIdx = currentNavStepIdx.value;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
}

function replayNavigation() {
  if (!isNavigating.value || !frozenNavRoute.value) return;
  pauseNavigation();
  setNavigationProgress(0);
  lastSpokenStepIdx = currentNavStepIdx.value;
  if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  playNavigation();
}

function playNavigation() {
  const route = frozenNavRoute.value;
  if (!isNavigating.value || !route || navTimer !== null || flightProgress.value >= 1) return;
  navigationPaused.value = false;
  const playbackSeconds = navigationPlaybackSeconds(route.coordTimeSec);
  let lastTs = performance.now();
  const tick = (now: number) => {
    navTimer = null;
    if (!isNavigating.value || navigationPaused.value) return;
    const dt = (now - lastTs) / 1000;
    lastTs = now;
    setNavigationProgress(flightProgress.value + (dt * simSpeed.value) / playbackSeconds);

    if (currentNavStepIdx.value !== lastSpokenStepIdx && currentNavStep.value) {
      lastSpokenStepIdx = currentNavStepIdx.value;
      if (lastSpokenStepIdx > 0) {
        speakZh(`进入下一航段：${currentNavStep.value.label}`);
      }
    }

    if (flightProgress.value >= 1) {
      navigationPaused.value = true;
      speakZh(`已抵达 ${activeRoute.value?.destination.zh ?? ''}。`);
      return;
    }
    navTimer = requestAnimationFrame(tick);
  };
  navTimer = requestAnimationFrame(tick);
}

function stopNavigation() {
  pauseNavigation();
  isNavigating.value = false;
  followShipNav.value = false;
  frozenNavRoute.value = null;
  planEpochMs.value = simEpochMs.value;
  cockpitView.value = false;
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

function toggleFollowShipNav() {
  cockpitView.value = false;
  followShipNav.value = !followShipNav.value;
  if (followShipNav.value) {
    mapRef.value?.focusCameraOnRoute(0.55);
  }
}

function toggleCockpitView() {
  cockpitView.value = !cockpitView.value;
  if (cockpitView.value) {
    viewMode.value = '3d';
  } else {
    mapRef.value?.focusCameraOnRoute();
  }
}

function toggleMapView() {
  cockpitView.value = false;
  viewMode.value = viewMode.value === '3d' ? '2d' : '3d';
}

/**
 * Build a compact shareable URL encoding the active route, spacecraft, reference frame, and orbit parameters.
 */
function buildShareUrl(): string {
  const params = new URLSearchParams();
  params.set('from', originId.value);
  params.set('to', destId.value);
  for (const [index, stop] of waypoints.value.entries()) {
    params.append('via', stop.bodyId);
    if (stop.refuelTons > 0) params.set(`fuel${index}`, String(stop.refuelTons));
  }
  params.set('mode', propulsionMode.value);
  params.set('ship', selectedShipId.value);
  params.set('frame', referenceFrame.value);
  if (referenceFrame.value === 'body_inertial') {
    params.set('forig', customFrameOriginId.value);
  }
  if (viewMode.value === '2d') {
    params.set('view', '2d');
  }
  if (propulsionMode.value === 'hohmann' && hohmannSpeedFactor.value > 1.02) params.set('spd', hohmannSpeedFactor.value.toFixed(1));
  if (propulsionMode.value !== 'nbody_maneuver') {
    if (originOrbitAltKm.value !== 200) params.set('oalt', String(originOrbitAltKm.value));
    if (originOrbitEcc.value > 0.01) params.set('oecc', originOrbitEcc.value.toFixed(2));
    if (originBurnAnomalyDeg.value > 0) params.set('onu', String(originBurnAnomalyDeg.value));
    for (const side of ['departure', 'arrival'] as const) {
      const orientation = parkingOrientations[side];
      if (orientation.manual) params.set(side === 'departure' ? 'oplane' : 'tplane', orientation.angles.join(','));
    }
    if (targetCaptureMode.value !== 'auto') params.set('cap', targetCaptureMode.value);
    if (targetCaptureMode.value !== 'flyby' && (targetCaptureMode.value !== 'auto' || arrivalParkingScale.value)) {
      params.set('talt', String(targetOrbitAltKm.value));
    }
    if (targetCaptureMode.value === 'elliptical') {
      params.set('tecc', targetOrbitEcc.value.toFixed(2));
    }
  }
  if (propulsionMode.value === 'constant_accel' || propulsionMode.value === 'accel_coast_decel') {
    params.set('acc', customAccelG.value.toFixed(2));
    if (propulsionMode.value === 'accel_coast_decel') params.set('coast', String(coastSpeedKmS.value));
  } else if (propulsionMode.value === 'warp') {
    params.set('warp', customWarp.value.toFixed(2));
  } else if (propulsionMode.value === 'hyperspace') {
    params.set('hyp', customHyperClass.value.toFixed(2));
  }
  const base = `${window.location.origin}${window.location.pathname}`;
  const isHash = window.location.hash.startsWith('#/');
  return isHash ? `${base}#/?${params.toString()}` : `${base}?${params.toString()}`;
}

async function copyShareLink() {
  const url = buildShareUrl();
  try {
    await navigator.clipboard.writeText(url);
  } catch {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    ta.remove();
  }
  // Also update browser address bar cleanly without reloading
  window.history.replaceState(null, '', url);
  shareCopied.value = true;
  if (shareCopiedTimer) clearTimeout(shareCopiedTimer);
  shareCopiedTimer = setTimeout(() => {
    shareCopied.value = false;
  }, 2200);
}

/**
 * Parse shared URL query parameters (works for both ?... and #/?...) and restore the exact route & parameters.
 */
function applyRouteFromUrl(query?: string): boolean {
  const hashQIdx = window.location.hash.indexOf('?');
  const rawQuery = query ??
    (hashQIdx >= 0 ? window.location.hash.slice(hashQIdx + 1) : window.location.search.replace(/^\?/, ''));
  if (!rawQuery) return false;

  const params = new URLSearchParams(rawQuery);
  if (params.has('wells')) includeGravityWells.value = params.get('wells') === '1';
  if (params.has('assist')) enableGravityAssist.value = params.get('assist') === '1';
  if (!params.has('from') && !params.has('to') && !params.has('ship') && !params.has('frame')) {
    return false;
  }

  const availableIds = bodiesById.value;
  const from = availableIds.get(params.get('from') ?? '');
  if (from) originId.value = from.id;
  const to = availableIds.get(params.get('to') ?? '');
  if (to) destId.value = to.id;
  waypoints.value = params.getAll('via').flatMap((bodyId, index) => {
    const body = availableIds.get(bodyId);
    if (!body) return [];
    const tons = Number(params.get(`fuel${index}`));
    return [{ bodyId: body.id, refuelTons: Number.isFinite(tons) && tons > 0 ? tons : 0 }];
  });
  const shipParam = params.get('ship');
  if (shipParam && SHIP_ROSTER.some((s) => s.id === shipParam)) {
    selectedShipId.value = shipParam;
  }
  const modeParam = params.get('mode') as PropulsionMode | null;
  if (modeParam && propulsionModes.some(({ id }) => id === modeParam)) {
    propulsionMode.value = modeParam;
  }
  const frameParam = params.get('frame') as ReferenceFrameId | null;
  if (frameParam && REFERENCE_FRAMES.some((f) => f.id === frameParam)) {
    referenceFrame.value = frameParam;
  }
  const frameOrigin = availableIds.get(params.get('forig') ?? '');
  if (frameOrigin) customFrameOriginId.value = frameOrigin.id;
  if (params.get('view') === '2d') viewMode.value = '2d';
  else if (params.get('view') === '3d') viewMode.value = '3d';

  const spd = Number(params.get('spd'));
  if (Number.isFinite(spd) && spd >= 1 && spd <= MAX_HOHMANN_SPEED_FACTOR) {
    hohmannSpeedFactor.value = spd;
  }
  const oalt = Number(params.get('oalt'));
  if (Number.isFinite(oalt) && oalt >= (departureParkingScale.value ? 0.001 : 150) && oalt <= 36000) originOrbitAltKm.value = oalt;
  const oecc = Number(params.get('oecc'));
  if (Number.isFinite(oecc) && oecc >= 0 && oecc <= 0.85) originOrbitEcc.value = oecc;
  const onu = Number(params.get('onu'));
  if (Number.isFinite(onu) && onu >= 0 && onu <= 360) originBurnAnomalyDeg.value = onu;
  if (modeParam && modeParam !== 'nbody_maneuver') {
    for (const side of ['departure', 'arrival'] as const) {
      const angles = params.get(side === 'departure' ? 'oplane' : 'tplane')?.split(',').map(Number);
      const enabled = angles?.length === 4 && angles.every((angle, index) =>
        Number.isFinite(angle) && angle >= 0 && angle <= (index === 0 ? 180 : 360));
      parkingOrientations[side].manual = Boolean(enabled);
      if (enabled) parkingOrientations[side].angles = angles as ParkingOrientation;
    }
  }

  const cap = params.get('cap');
  if (cap === 'auto' || cap === 'circular' || cap === 'elliptical' || cap === 'aerobrake' || cap === 'flyby') {
    targetCaptureMode.value = cap;
  }
  const talt = Number(params.get('talt'));
  if (Number.isFinite(talt) && talt >= (arrivalParkingScale.value ? 0.001 : 100) && talt <= 50000) targetOrbitAltKm.value = talt;
  const tecc = Number(params.get('tecc'));
  if (Number.isFinite(tecc) && tecc >= 0.05 && tecc <= 0.95) targetOrbitEcc.value = tecc;

  const acc = Number(params.get('acc'));
  if (Number.isFinite(acc) && acc > 0) customAccelG.value = acc;
  const coast = Number(params.get('coast'));
  if (modeParam === 'accel_coast_decel' && Number.isFinite(coast) && coast >= 0 && coast <= C_KM_S) {
    coastSpeedKmS.value = coast;
  }
  const warp = Number(params.get('warp'));
  if (Number.isFinite(warp) && warp >= 1 && warp < 10) customWarp.value = warp;
  const hyp = Number(params.get('hyp'));
  if (Number.isFinite(hyp) && hyp >= 0.2) customHyperClass.value = hyp;

  return true;
}

// Search & Filtering
const searchCategories = computed(() => [...new Set(allBodies.value.map((body) => body.category))]);
const hasSearchFilters = computed(() => searchCategory.value !== 'all' || searchMaxDistance.value !== '');
const searchResults = computed(() => {
  if (!hasSearchFilters.value) return bodyCatalog.value.search(searchQuery.value);
  const limit = searchMaxDistance.value === '' ? Infinity : Number(searchMaxDistance.value);
  const results = bodyCatalog.value.query(searchQuery.value, (body) =>
    (searchCategory.value === 'all' || searchCategory.value === body.category) && body.distLy <= limit,
  );
  if (!searchQuery.value.trim()) results.sort((a, b) => a.distLy - b.distLy);
  return results.slice(0, 16);
});
const mapSearchMatches = computed(() => searchOpen.value && (searchQuery.value.trim() || hasSearchFilters.value)
  ? searchResults.value : []);

function toggleSearchFilters() {
  searchFiltersOpen.value = !searchOpen.value || !searchFiltersOpen.value;
  searchOpen.value = true;
}

function resetSearchFilters() {
  searchCategory.value = 'all';
  searchMaxDistance.value = '';
}

function bodyLocation(body: CelestialBody): string {
  const parent = body.orbit && bodiesById.value.get(body.orbit.parentId);
  const distance = `距太阳 ${formatDistanceLy(body.distLy)}`;
  if (parent) return `环绕 ${parent.zh} · ${distance}`;
  return body.con ? `${body.con} · ${distance}` : distance;
}

function clearSearch() {
  searchQuery.value = '';
  searchTargetId.value = null;
  searchOpen.value = true;
  searchInput.value?.focus();
}

function openFirstSearchResult() {
  const first = searchResults.value[0];
  if ((searchQuery.value.trim() || hasSearchFilters.value) && first) pickSearchResult(first);
}

function pickSearchResult(body: CelestialBody) {
  if (pickingTarget.value) {
    pickSearchEndpoint(pickingTarget.value, body);
  } else {
    openSearchPlace(body);
  }
}

function openSearchPlace(body: CelestialBody, showReviews = false) {
  searchOpen.value = false;
  searchInput.value?.blur();
  onSelectBody(body);
  searchTargetId.value = body.id;
  commentsExpanded.value = showReviews;
  mapRef.value?.flyToBody(body);
}

function pickInspectorEndpoint(target: RoutePointKind, body: CelestialBody) {
  pickSearchEndpoint(target, body, false);
}

function pickSearchEndpoint(target: RoutePointKind, body: CelestialBody, openPlanner = true) {
  if (target === 'waypoint' && (!canAddWaypoint.value || isLastRouteStop(body))) return;
  if (target === 'origin') setAsOrigin(body);
  else if (target === 'destination') setAsDest(body);
  else {
    waypoints.value = [...waypoints.value, { bodyId: body.id, refuelTons: 0 }];
    panelCollapsed.value = false;
  }
  contextMenu.value = null;
  pickingTarget.value = null;
  searchQuery.value = '';
  searchOpen.value = false;
  if (compactLayout.value && openPlanner) {
    searchInput.value?.blur();
    mobilePlannerOpen.value = true;
  }
}

const canAddWaypoint = computed(() => propulsionMode.value !== 'nbody_maneuver' && !isNavigating.value && !historicalRoute.value);

function isLastRouteStop(body: CelestialBody): boolean {
  return body.id === (waypoints.value.at(-1)?.bodyId ?? originId.value) || body.id === destId.value;
}

// KSP-style right-click context menu state
type ContextPosition = { x: number; y: number; touch: boolean };
const contextMenu = shallowRef<(ContextPosition & { body: CelestialBody | null }) | null>(null);
const contextMenuElement = ref<HTMLElement | null>(null);

function onContextBody(payload: ContextPosition & { body: CelestialBody }) {
  void openContextMenu(payload);
}

function onContextSpacecraft(position: ContextPosition) {
  if (activeRoute.value && (isNavigating.value || historicalRoute.value)) {
    void openContextMenu({ ...position, body: null });
  }
}

async function openContextMenu(payload: ContextPosition & { body: CelestialBody | null }) {
  closeMapOverlays();
  if (payload.touch) {
    mobilePlannerOpen.value = false;
    searchInput.value?.blur();
  }
  contextMenu.value = payload;
  if (payload.touch) return;
  await nextTick();
  const box = contextMenuElement.value?.getBoundingClientRect();
  if (!box || contextMenu.value !== payload) return;
  contextMenu.value = {
    ...payload,
    x: Math.max(8, Math.min(payload.x, window.innerWidth - box.width - 8)),
    y: Math.max(8, Math.min(payload.y, window.innerHeight - box.height - 8)),
  };
}

function closeMapOverlays() {
  contextMenu.value = null;
  searchOpen.value = false;
  frameMenuOpen.value = false;
  mobileToolsOpen.value = false;
  displayPopoverOpen.value = false;
}

const contextFrameShortcut = computed<{ id: ReferenceFrameId; label: string } | null>(() => {
  const id = contextMenu.value?.body?.id;
  if (id === 'sol') return { id: 'heliocentric_ecliptic', label: '日心惯性系' };
  if (id === 'earth') return { id: 'sun_earth_rotating', label: '日地旋转系 (Principia)' };
  if (id === 'moon') return { id: 'earth_moon_rotating', label: '地月旋转系 (Principia)' };
  if (id === 'mars') return { id: 'sun_mars_rotating', label: '日火旋转系 (Principia)' };
  if (id === 'sgr-a' || contextMenu.value?.body?.category === 'local_group') {
    return { id: 'galactocentric', label: '银道 / 银心系' };
  }
  return null;
});

function ctxFocusSpacecraft() {
  contextMenu.value = null;
  mapRef.value?.focusSpacecraft();
}

function ctxCockpitView() {
  contextMenu.value = null;
  if (isNavigating.value && !cockpitView.value) toggleCockpitView();
}

function ctxShowRoute() {
  contextMenu.value = null;
  followShipNav.value = false;
  mapRef.value?.focusCameraOnRoute();
}

function ctxFocus() {
  if (!contextMenu.value?.body) return;
  const b = contextMenu.value.body;
  selectedBody.value = b;
  mapRef.value?.flyToBody(b);
  contextMenu.value = null;
}

function ctxSetDest() {
  if (!contextMenu.value?.body) return;
  setAsDest(contextMenu.value.body);
  contextMenu.value = null;
}

function ctxSetOrigin() {
  if (!contextMenu.value?.body) return;
  setAsOrigin(contextMenu.value.body);
  contextMenu.value = null;
}

function ctxInspectOrbit() {
  if (!contextMenu.value?.body) return;
  selectedBody.value = contextMenu.value.body;
  contextMenu.value = null;
}

function ctxSwitchFrame(frameId: ReferenceFrameId) {
  referenceFrame.value = frameId;
  if (contextMenu.value?.body) {
    selectedBody.value = contextMenu.value.body;
  }
  contextMenu.value = null;
}

function setAsCustomFrameOrigin(body: CelestialBody) {
  customFrameOriginId.value = body.id;
  referenceFrame.value = 'body_inertial';
  selectedBody.value = body;
  mapRef.value?.flyToBody(body);
}

function ctxSetFrameOrigin() {
  if (!contextMenu.value?.body) return;
  setAsCustomFrameOrigin(contextMenu.value.body);
  contextMenu.value = null;
}

function isFavorite(bodyId: string): boolean {
  return favoriteBodyIds.value.includes(bodyId);
}

function toggleFavorite(bodyId: string) {
  if (favoriteBodyIds.value.includes(bodyId)) {
    favoriteBodyIds.value = favoriteBodyIds.value.filter((id) => id !== bodyId);
  } else {
    favoriteBodyIds.value = [bodyId, ...favoriteBodyIds.value];
  }
}

function ctxToggleFavorite() {
  if (!contextMenu.value?.body) return;
  toggleFavorite(contextMenu.value.body.id);
  contextMenu.value = null;
}

async function loadSelectedBodyCommunity(body: CelestialBody) {
  commentsLoading.value = true;
  communityError.value = '';
  selectedBodyLikes.value = 0;
  try {
    const [res, stat] = await Promise.all([
      fetchBodyComments(body.id, 30),
      fetchBodyStat(body.id),
    ]);
    if (selectedBody.value?.id === body.id) {
      bodyComments.value = res.comments;
      bodyCommentStats.value = res.stats;
      selectedBodyLikes.value = stat?.like_count ?? 0;
    }
  } catch (err) {
    if (selectedBody.value?.id === body.id) {
      bodyComments.value = [];
      bodyCommentStats.value = { count: 0, avgRating: 0 };
      communityError.value = err instanceof Error ? err.message : '评论加载失败';
    }
  } finally {
    if (selectedBody.value?.id === body.id) commentsLoading.value = false;
  }
}

async function likeSelectedBody() {
  if (!selectedBody.value) return;
  selectedBodyLikes.value += 1;
  const updated = await hitBodyStat({
    bodyId: selectedBody.value.id,
    bodyName: selectedBody.value.zh,
    category: selectedBody.value.category,
    kind: 'like',
  });
  if (updated) {
    selectedBodyLikes.value = updated.like_count;
  }
}

async function submitBodyComment() {
  if (!selectedBody.value || !commentDraftText.value.trim() || commentSubmitting.value) return;
  communityError.value = '';
  commentSubmitting.value = true;
  try {
    const created = await postBodyComment({
      bodyId: selectedBody.value.id,
      bodyName: selectedBody.value.zh,
      author: commentAuthor.value.trim() || '匿名宇航员',
      shipName: selectedShip.value.zh.split(/[（(]/)[0]?.trim() || selectedShip.value.zh,
      rating: commentDraftRating.value,
      content: commentDraftText.value.trim(),
    });
    bodyComments.value = [created, ...bodyComments.value];
    const nextCount = bodyCommentStats.value.count + 1;
    const prevSum = bodyCommentStats.value.avgRating * bodyCommentStats.value.count;
    bodyCommentStats.value = {
      count: nextCount,
      avgRating: (prevSum + created.rating) / nextCount,
    };
    commentDraftText.value = '';
  } catch (err) {
    communityError.value = err instanceof Error ? err.message : '评论发布失败';
  } finally {
    commentSubmitting.value = false;
  }
}

async function upvoteComment(c: BodyComment) {
  communityError.value = '';
  try {
    c.likes = await likeBodyComment(c.id);
  } catch (err) {
    communityError.value = err instanceof Error ? err.message : '点赞失败';
  }
}

watch(communityAccount, () => {
  if (selectedBody.value) void loadSelectedBodyCommunity(selectedBody.value);
});

onMounted(() => {
  void requestAccount('me')
    .then((account) => {
      if (!communityAccount.value) communityAccount.value = account;
    })
    .catch(() => {});
});

function onLeaderboardFlyTo(bodyId: string) {
  const b = bodiesById.value.get(bodyId);
  if (!b) return;
  selectedBody.value = b;
  mapRef.value?.flyToBody(b);
}

function onLeaderboardRouteTo(bodyId: string) {
  const b = bodiesById.value.get(bodyId);
  if (!b) return;
  setAsDest(b);
  setTimeout(() => mapRef.value?.focusCameraOnRoute(), 80);
}

watch(selectedBody, (b) => {
  if (!b) {
    bodyComments.value = [];
    bodyCommentStats.value = { count: 0, avgRating: 0 };
    selectedBodyLikes.value = 0;
    return;
  }
  void loadSelectedBodyCommunity(b);
  void hitBodyStat({
    bodyId: b.id,
    bodyName: b.zh,
    category: b.category,
    kind: 'view',
  });
});

function onSelectBody(body: CelestialBody) {
  contextMenu.value = null;
  if (pickingTarget.value) {
    pickSearchEndpoint(pickingTarget.value, body);
    return;
  }
  if (compactLayout.value) mobilePlannerOpen.value = false;
  selectedBody.value = body;
}

function setAsOrigin(body: CelestialBody) {
  originBody.value = body;
  planEpochMs.value = simEpochMs.value;
  setTimeout(() => mapRef.value?.focusCameraOnRoute(), 60);
}

function setAsDest(body: CelestialBody) {
  destBody.value = body;
  planEpochMs.value = simEpochMs.value;
  setTimeout(() => mapRef.value?.focusCameraOnRoute(), 60);
}

function swapOD() {
  const tmp = originBody.value;
  originBody.value = destBody.value;
  destBody.value = tmp;
  waypoints.value = [...waypoints.value].reverse();
  planEpochMs.value = simEpochMs.value;
}

function onSelectShip(ship: ShipSpec) {
  selectedShip.value = ship;
  customAccelG.value = ship.cruiseAccelG;
  if (ship.cruiseWarp) customWarp.value = ship.cruiseWarp;
  if (ship.hyperdriveClass) customHyperClass.value = ship.hyperdriveClass;
  if (ship.orbitalDepot) {
    starshipPayloadTons.value = ship.orbitalDepot.defaultPayloadTons;
    depotRefuelMode.value = 'leo_depot';
  }
  propulsionMode.value = ship.defaultMode;
}

// Presets
interface RoutePreset {
  label: string;
  originMatch: string;
  destMatch: string;
  shipId: string;
  mode: PropulsionMode;
  frame?: ReferenceFrameId;
  waypoints?: { bodyId: string; refuelTons: number }[];
  coastSpeedKmS?: number;
}

const routePresets: RoutePreset[] = [
  {
    label: '地月 · 阿波罗',
    originMatch: 'earth',
    destMatch: 'moon',
    shipId: 'apollo-csm',
    mode: 'hohmann',
    frame: 'geocentric_equatorial',
  },
  {
    label: '火星 · 星舰V3',
    originMatch: 'earth',
    destMatch: 'mars',
    shipId: 'starship-v3',
    mode: 'hohmann',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '土星 · 木星引力弹弓',
    originMatch: 'earth',
    destMatch: 'saturn',
    shipId: 'starship-v4',
    mode: 'hohmann',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '挽救计划 · 阿德里安',
    originMatch: 'earth',
    destMatch: 'adrian-hailmary',
    shipId: HAIL_MARY_CONSTANT_ACCEL.id,
    mode: 'constant_accel',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '挽救计划 · 洛基母星',
    originMatch: 'earth',
    destMatch: 'erid-hailmary',
    shipId: 'hail-mary',
    mode: 'accel_coast_decel',
    frame: 'heliocentric_ecliptic',
    waypoints: [{ bodyId: 'adrian-hailmary', refuelTons: 2000 }],
    coastSpeedKmS: 0.89 * C_KM_S,
  },
  {
    label: '相对论演示 · 开普勒 186f',
    originMatch: 'earth',
    destMatch: 'kepler-186f',
    shipId: RELATIVITY_DEMO_SHIP.id,
    mode: 'constant_accel',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '三体 · 第一舰队',
    originMatch: 'trisolaris',
    destMatch: 'earth',
    shipId: 'trisolaris-first-fleet',
    mode: 'accel_coast_decel',
    coastSpeedKmS: 0.011 * C_KM_S,
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '三体 · 第二舰队',
    originMatch: 'trisolaris',
    destMatch: 'earth',
    shipId: 'trisolaris-second-fleet',
    mode: 'warp',
    frame: 'heliocentric_ecliptic',
  },
  {
    label: '星际穿越 · 米勒星球',
    originMatch: 'earth',
    destMatch: 'miller-planet',
    shipId: 'endurance',
    mode: 'wormhole',
    frame: 'galactocentric',
  },
  {
    label: '瓦肯星 · 企业号',
    originMatch: 'earth',
    destMatch: 'vulcan-startrek',
    shipId: 'enterprise-d',
    mode: 'warp',
    frame: 'galactocentric',
  },
  {
    label: '群星 · L-星门终末出口',
    originMatch: 'earth',
    destMatch: 'terminal-egress',
    shipId: 'stellaris-titan',
    mode: 'wormhole',
    frame: 'galactocentric',
  },
  {
    label: '仙女座M31 · 虫洞',
    originMatch: 'earth',
    destMatch: 'andromeda',
    shipId: 'endurance',
    mode: 'wormhole',
    frame: 'galactocentric',
  },
];

function findBodyByKey(key: string): CelestialBody | undefined {
  return bodiesById.value.get(key.toLowerCase()) ?? bodyCatalog.value.search(key)[0];
}

function applyPreset(p: RoutePreset) {
  waypoints.value = p.waypoints?.map((stop) => ({ ...stop })) ?? [];
  const o = findBodyByKey(p.originMatch);
  const d = findBodyByKey(p.destMatch);
  const s = SHIP_ROSTER.find((x) => x.id === p.shipId);
  if (o) originBody.value = o;
  if (d) destBody.value = d;
  if (s) {
    selectedShip.value = s;
    customAccelG.value = s.cruiseAccelG;
    if (s.cruiseWarp) customWarp.value = s.cruiseWarp;
    if (s.hyperdriveClass) customHyperClass.value = s.hyperdriveClass;
    if (s.orbitalDepot) {
      starshipPayloadTons.value = p.destMatch === 'saturn' ? 40 : s.orbitalDepot.defaultPayloadTons;
      depotRefuelMode.value = p.destMatch === 'saturn' ? 'heeo_depot' : 'leo_depot';
    }
  }
  propulsionMode.value = p.mode;
  if (p.mode === 'accel_coast_decel') coastSpeedKmS.value = p.coastSpeedKmS ?? 0;
  if (p.mode === 'wormhole') showWormholes.value = true;
  if (p.frame) referenceFrame.value = p.frame;
  planEpochMs.value = simEpochMs.value;
  setTimeout(() => mapRef.value?.focusCameraOnRoute(), 60);
}

const selectedFrameCoord = computed<[string, string, string]>(() => {
  if (!selectedBody.value) return ['0', '0', '0'];
  const earth = solarBodies.value.find((b) => b.id === 'earth');
  const v = transformToFrame(selectedBody.value.posLy, referenceFrame.value, {
    earthPosLy: earth?.posLy ?? [AU_IN_LY, 0, 0],
    timeMs: simEpochMs.value,
    shipPosLy: originBody.value?.posLy,
    customOriginId: customFrameOriginId.value,
    customOriginPosLy: customFrameOriginBody.value?.posLy,
  });
  if (cameraTelemetry.value.camDistLy < 0.05) {
    return [
      `${(v[0] / AU_IN_LY).toFixed(3)} AU`,
      `${(v[1] / AU_IN_LY).toFixed(3)} AU`,
      `${(v[2] / AU_IN_LY).toFixed(3)} AU`,
    ];
  }
  return [`${v[0].toFixed(2)} ly`, `${v[1].toFixed(2)} ly`, `${v[2].toFixed(2)} ly`];
});

function categoryLabel(cat: BodyCategory): string {
  const map: Record<BodyCategory, string> = {
    solar_star: '恒星 (太阳)',
    planet: '太阳系行星',
    moon: '天然卫星',
    dwarf_planet: '矮行星',
    spacecraft_landmark: '探测器',
    nearby_star: '近邻恒星',
    bright_star: '亮星',
    exoplanet_host: '系外行星母星',
    exoplanet: '真实系外行星',
    scifi_planet: '科幻行星 / 卫星',
    scifi_galaxy: '科幻星系',
    black_hole: '黑洞',
    nebula: '星云 / 星团',
    galaxy: '河外星系',
    star_cluster: '星团与星群',
    local_group: '本星系群星系',
    wormhole: '虫洞节点',
  };
  return map[cat] ?? cat;
}

function bodyMassLabel(body: CelestialBody): string {
  if (body.massKg === undefined || body.massKg <= 0) return '';
  if (body.category === 'solar_star' || body.category === 'nearby_star' ||
      body.category === 'bright_star' || body.category === 'exoplanet_host') {
    return `质量 ${(body.massSolar ?? body.massKg / 1.98847e30).toPrecision(3)} M☉`;
  }
  const earthMasses = body.massKg / 5.9722e24;
  if (earthMasses >= 0.01) return `质量 ${Number(earthMasses.toPrecision(3))} M⊕`;
  if (body.massKg >= 1e12) return `质量 ${formatMassTons(body.massKg / 1000)}`;
  return `质量 ${new Intl.NumberFormat('zh-CN', { maximumSignificantDigits: 3 }).format(body.massKg)} kg`;
}

const fictionParameterLabels = { official: '官方设定', game: '游戏数据', community: '第三方考据', estimate: '推算' };

function bodyMassSourceLabel(source: NonNullable<CelestialBody['massSource']>): string {
  if (source === 'orbital-derived') return '质量·轨道反推';
  if (source === 'game-catalog') return '质量·KSP 设定数据';
  if (source === 'spectral-estimate') return '质量·光谱估算';
  if (source === 'fictional-parameter') return '质量·设定参数';
  return '质量·星表数据';
}

function resetSavedSettings() {
  starMapStore.resetAll();
  setTimeout(() => mapRef.value?.focusCameraOnRoute(), 80);
}

type HygTuple = [
  number, // 0: id
  string, // 1: name
  string, // 2: zh
  string, // 3: note
  string, // 4: con
  string, // 5: spect
  number, // 6: x
  number, // 7: y
  number, // 8: z
  number, // 9: dist
  number, // 10: mag
  number, // 11: ci
  number, // 12: vx
  number, // 13: vy
  number, // 14: vz
  number, // 15: featured (0|1)
];

function updateBootSplash(pct: number, text: string) {
  const bar = document.getElementById('boot-splash-bar');
  const status = document.getElementById('boot-splash-status');
  if (bar) bar.style.width = `${Math.max(8, Math.min(100, pct))}%`;
  if (status) status.textContent = text;
}

function dismissBootSplash() {
  const el = document.getElementById('astronav-boot-splash');
  if (!el) return;
  updateBootSplash(100, '星图与轨道引擎已就绪');
  el.classList.add('is-ready');
  setTimeout(() => el.remove(), 480);
}

onMounted(async () => {
  const galaxiesRequest = loadGalaxyCatalog(deepSpaceBodies.value);
  try {
    updateBootSplash(22, '正在加载 54,000+ 真实 HYG 星表数据...');
    const res = await fetch('/data/stars-hyg.json');
    let rawText = '';
    const totalBytes = Number(res.headers.get('content-length') || 0);
    if (res.body && totalBytes > 0) {
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let received = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          received += value.byteLength;
          rawText += decoder.decode(value, { stream: true });
          const ratio = Math.min(1, received / totalBytes);
          const mbDone = (received / 1_048_576).toFixed(1);
          const mbAll = (totalBytes / 1_048_576).toFixed(1);
          updateBootSplash(22 + ratio * 52, `正在下载星表数据 (${mbDone} / ${mbAll} MB)...`);
        }
      }
      rawText += decoder.decode();
    } else {
      rawText = await res.text();
    }
    updateBootSplash(78, '正在解析星表与构建银河系 / 科幻星系模型...');
    const json = JSON.parse(rawText) as { format?: string; aliases?: Record<number, string[]>; stars: Array<HygTuple | HygStarRaw> };
    const realHyg: CelestialBody[] = [];

    if (json.format === 'tuple') {
      const tuples = json.stars as HygTuple[];
      for (let i = 0; i < tuples.length; i++) {
        const t = tuples[i]!;
        if (t[0] === 0) continue; // Sun is in solarBodies
        const massSolar = estimateStellarMassSolar(t[5], t[11]);
        realHyg.push({
          id: `hyg-${t[0]}`,
          name: t[1],
          zh: MULTIPLE_STAR_NAMES[`hyg-${t[0]}`] ?? (t[2] || t[1]),
          aliases: MULTIPLE_STAR_NAMES[`hyg-${t[0]}`] ? [t[2], ...(json.aliases?.[t[0]] ?? [])] : json.aliases?.[t[0]],
          category: t[9] <= 55 ? 'nearby_star' : 'bright_star',
          note: t[3] || undefined,
          con: t[4] || undefined,
          spect: t[5] || undefined,
          massSolar,
          massKg: massSolar * 1.98847e30,
          massSource: 'spectral-estimate',
          posLy: [t[6], t[7], t[8]],
          velKmS: [t[12], t[13], t[14]],
          distLy: t[9],
          mag: t[10],
          ci: t[11],
          color: bvToHexColor(t[11]),
          featured: t[15] === 1,
        });
      }
    } else {
      for (const s of json.stars as HygStarRaw[]) {
        if (s.id === 'hyg-0') continue;
        const massSolar = estimateStellarMassSolar(s.spect, s.ci);
        realHyg.push({
          id: s.id,
          name: s.name,
          zh: s.zh || s.name,
          category: s.dist <= 55 ? 'nearby_star' : 'bright_star',
          note: s.note,
          posLy: [s.x, s.y, s.z],
          velKmS: [s.vx, s.vy, s.vz],
          distLy: s.dist,
          mag: s.mag,
          spect: s.spect,
          massSolar,
          massKg: massSolar * 1.98847e30,
          massSource: 'spectral-estimate',
          ci: s.ci,
          color: bvToHexColor(s.ci),
          con: s.con,
          featured: s.featured,
        });
      }
    }

    // Merge 51,800+ real HYG stars + famous Milky Way supergiants/pulsars + 2,500 selectable spiral-arm stars!
    hygStars.value = [...realHyg, ...FAMOUS_GALACTIC_STARS.map(withMessierMetadata), ...generateMilkyWaySectorStars(2500)];

    // Build real confirmed exoplanets & sci-fi movie planets orbiting their host stars!
    updateBootSplash(92, '正在初始化 3D 场景与太阳系历表...');
    const hostPool = [...solarBodies.value, ...hygStars.value, ...deepSpaceBodies.value];
    exoHostLookup = new Map(hostPool.map((b) => [b.id, b]));
    exoplanetBodies.value = buildExoplanetBodies(hostPool, new Date(simEpochMs.value));

    galaxies.value = await galaxiesRequest;
    // Restore shared routes after loading all catalog groups.
    applyRouteFromUrl();

    // Start focused on current/restored/shared route!
    setTimeout(() => {
      mapRef.value?.focusCameraOnRoute();
      dismissBootSplash();
    }, 140);
  } catch (err) {
    console.error('Failed to load HYG star catalog:', err);
    dismissBootSplash();
  } finally {
    loadingStars.value = false;
  }
});

const onDocClick = (e: MouseEvent) => {
  const target = e.target as HTMLElement | null;
  if (!target?.closest('.search-card')) {
    searchOpen.value = false;
  }
  if (!target?.closest('.frame-card')) {
    frameMenuOpen.value = false;
  }
  if (!target?.closest('.ksp-context-menu')) {
    contextMenu.value = null;
  }
  if (!target?.closest('.right-map-tools')) {
    displayPopoverOpen.value = false;
    mobileToolsOpen.value = false;
  }
};
onMounted(() => {
  compactQuery = window.matchMedia('(max-width: 820px), (pointer: coarse) and (max-height: 540px)');
  updateCompactLayout();
  compactQuery.addEventListener('change', updateCompactLayout);
  document.addEventListener('click', onDocClick);
  document.addEventListener('keydown', onTimeWarpKey);

  // Continuous live Time Warp loop for planetary motion
  let prev = performance.now();
  const clockTick = (now: number) => {
    simClockRaf = requestAnimationFrame(clockTick);
    const dt = Math.min(0.1, (now - prev) / 1000);
    prev = now;
    if (!timePaused.value && !isNavigating.value) {
      let epoch = simEpochMs.value + dt * timeWarpSecPerSec.value * 1000;
      const route = historicalRoute.value;
      if (route?.launchEpochMs) {
        const end = route.launchEpochMs + route.coordTimeSec * 1000;
        epoch = Math.max(route.launchEpochMs, Math.min(end, epoch));
        if (epoch >= end) timePaused.value = true;
      }
      setSimulationEpoch(epoch);
    }
  };
  simClockRaf = requestAnimationFrame(clockTick);
});
onBeforeUnmount(() => {
  missionRequest?.abort();
  compactQuery?.removeEventListener('change', updateCompactLayout);
  document.removeEventListener('click', onDocClick);
  document.removeEventListener('keydown', onTimeWarpKey);
  cancelAnimationFrame(simClockRaf);
  stopNavigation();
});

watch(
  () => [originBody.value?.id, destBody.value?.id],
  () => {
    if (isNavigating.value) stopNavigation();
  },
);
</script>

<style scoped lang="scss">
.map-page {
  position: relative;
  width: 100vw;
  height: 100vh;
  height: 100dvh;
  min-height: 0 !important;
  overflow: hidden;
  padding: 0 !important;
  color: #111827;
}

/* ==================== LEFT NAVIGATION DOCK (AMAP / STARROUTEX CLEAN WHITE) ==================== */
.left-dock {
  position: absolute;
  top: 16px;
  left: 16px;
  bottom: 16px;
  width: 348px;
  z-index: 35;
  display: flex;
  flex-direction: column;
  gap: 10px;
  pointer-events: none;

  &.collapsed {
    bottom: auto;
  }
}

.search-card {
  position: relative;
  pointer-events: auto;
  height: 44px;
  padding: 0 12px;
  display: flex;
  align-items: center;
  gap: 8px;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
}

.search-input {
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  font-size: 13.5px;
  color: #111827;
  background: transparent;

  &::placeholder {
    color: #9ca3af;
  }
}

.search-input::-webkit-search-cancel-button {
  display: none;
}

.clear-btn {
  border: 0;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;
}

.collapse-btn {
  border: none;
  background: transparent;
  color: #6b7280;
  width: 28px;
  height: 28px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: #f3f4f6;
    color: #111827;
  }
}

.search-dropdown {
  position: absolute;
  top: 50px;
  left: 0;
  right: 0;
  max-height: 340px;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
  padding: 6px;
  z-index: 60;
}

.search-filter-btn.active {
  color: #086ac4;
  background: #e6f3ff;
}

.search-filters {
  position: sticky;
  top: 0;
  z-index: 1;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  padding: 12px;
  background: white;
  border-bottom: 1px solid #e2e8f0;

  label {
    min-width: 0;
    display: grid;
    gap: 4px;
    color: #475569;
    font-size: 12px;
  }

  input, select {
    width: 100%;
    min-height: 36px;
    padding: 4px 7px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: white;
    color: #1e293b;
    font: inherit;
  }
}

.search-row {
  padding: 4px 6px 8px;
  border-bottom: 1px solid #e2e8f0;

  &:last-child {
    border-bottom: 0;
  }
}

.search-empty {
  padding: 16px;
  color: #475569;
  font-size: 13px;
}

.row-dot {
  flex: 0 0 8px;
  height: 8px;
  margin-top: 6px;
  border-radius: 50%;
}

.row-main {
  display: flex;
  align-items: flex-start;
  width: 100%;
  gap: 9px;
  padding: 8px;
  border: 0;
  border-radius: 7px;
  background: transparent;
  text-align: left;
  cursor: pointer;

  &:hover {
    background: #f1f5f9;
  }
}

.row-info {
  display: grid;
  gap: 2px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.row-name {
  font-size: 14px;
  font-weight: 650;
  color: #111827;
}

.row-en,
.row-meta,
.row-note {
  font-size: 12px;
  color: #475569;
}

.row-note {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
}

.row-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  padding-left: 25px;
}

.result-action {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  border: 0;
  min-height: 32px;
  padding: 3px 8px;
  border-radius: 6px;
  font-size: 12px;
  color: #334155;
  background: #f1f5f9;
  cursor: pointer;

  &:hover {
    background: #e2e8f0;
  }

  &:disabled {
    opacity: 0.55;
    cursor: default;
  }

  &.active {
    color: #92400e;
    background: #fef3c7;
  }
}

.planner-card {
  pointer-events: auto;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.24);
  overflow-y: auto;
  display: flex;
  flex-direction: column;
}

.mode-tab-bar {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  border-bottom: 1px solid #f0f2f5;
  padding: 4px 4px 0;
}

.mode-tab {
  border: none;
  background: transparent;
  padding: 10px 2px;
  font-size: 12px;
  font-weight: 500;
  color: #6b7280;
  cursor: pointer;
  border-bottom: 2px solid transparent;
  transition: color 0.14s ease, border-color 0.14s ease;

  &:hover {
    color: #111827;
  }

  &.active {
    color: #1677ff;
    font-weight: 600;
    border-bottom-color: #1677ff;
  }
}

.nbody-dual-sliders {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.handle-lbl {
  font-weight: 600;
  &.pro {
    color: #15803d;
  }
  &.norm {
    color: #7e22ce;
  }
  &.rad {
    color: #0e7490;
  }
}

.horizon-pills {
  display: inline-flex;
  gap: 3px;
}

.h-chip {
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #4b5563;
  font-size: 10.5px;
  padding: 2px 6px;
  border-radius: 5px;
  cursor: pointer;

  &.active {
    background: #1677ff;
    border-color: #1677ff;
    color: #ffffff;
    font-weight: 600;
  }
}

.node-list-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 5px;
  margin: 6px 0;
}

.node-pill {
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  font-size: 11px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;

  &.active {
    background: #1677ff;
    border-color: #1677ff;
    color: #ffffff;
    font-weight: 600;
  }
}

.node-add-btn {
  border: 1px dashed #1677ff;
  background: #eff6ff;
  color: #1677ff;
  font-size: 11px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;

  &:hover {
    background: #dbeafe;
  }
}

.active-node-editor {
  background: #ffffff;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  padding: 8px 10px;
  margin-bottom: 6px;
}

.node-footer-actions {
  display: flex;
  gap: 6px;
  margin-top: 4px;
}

.nbody-preset.danger {
  color: #dc2626;
  border-color: #fecaca;

  &:hover {
    background: #fef2f2;
    border-color: #ef4444;
    color: #dc2626;
  }
}

.nbody-quick-row {
  display: flex;
  gap: 6px;
  margin-top: 8px;
}

.nbody-preset {
  flex: 1;
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  font-size: 11px;
  padding: 4px 4px;
  border-radius: 6px;
  cursor: pointer;

  &:hover {
    border-color: #1677ff;
    color: #1677ff;
    background: #eff6ff;
  }
}

.od-section {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 14px 10px;
}

.od-inputs {
  flex: 1;
  min-width: 0;
  background: #f5f7fa;
  border-radius: 8px;
  padding: 6px 10px;
}

.od-line {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 30px;
  cursor: pointer;

  &:hover .od-text {
    color: #1677ff;
  }
}

.dot-pin {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  font-size: 10.5px;
  font-weight: 600;
  color: #ffffff;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

  &.origin {
    background: #10b981;
  }
  &.dest {
    background: #ef4444;
  }
}

.od-text {
  flex: 1;
  font-size: 13.5px;
  font-weight: 500;
  color: #111827;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.od-sub {
  font-size: 11.5px;
  color: #9ca3af;
}

.od-sep {
  height: 1px;
  background: #e5e7eb;
  margin: 2px 0 2px 26px;
}

.waypoint-row {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 3px 0;

  button {
    flex: 0 0 auto;
    min-width: 28px;
    min-height: 32px;
    border: 0;
    background: transparent;
    color: #475569;
    cursor: pointer;
  }

  button:disabled {
    opacity: 0.35;
    cursor: default;
  }
}

.waypoint-number {
  flex: 0 0 22px;
  text-align: center;
  color: #0369a1;
  font-size: 12px;
  font-weight: 700;
}

.waypoint-refuel {
  display: flex;
  align-items: center;
  gap: 5px;
  margin: 0 0 4px 26px;
  min-height: 32px;
  font-size: 12px;
  color: #475569;

  input {
    width: 85px;
    min-height: 30px;
    padding: 2px 6px;
    border: 1px solid #cbd5e1;
    border-radius: 6px;
    background: #fff;
    color: #0f172a;
  }
}

.waypoint-add {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  align-self: flex-start;
  min-height: 32px;
  padding: 3px 6px;
  border: 0;
  background: transparent;
  color: #0369a1;
  cursor: pointer;
}

.swap-btn {
  width: 32px;
  height: 32px;
  border: 1px solid #e5e7eb;
  background: #ffffff;
  border-radius: 8px;
  color: #4b5563;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    border-color: #1677ff;
    color: #1677ff;
  }
}

.preset-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  padding: 0 14px 10px;
}

.preset-tag {
  border: 1px solid #e5e7eb;
  background: #f9fafb;
  color: #4b5563;
  font-size: 11.5px;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;

  &:hover {
    border-color: #93c5fd;
    color: #1677ff;
    background: #eff6ff;
  }
}

.ship-selector-row {
  margin: 0 14px 10px;
  padding: 10px 12px;
  background: #f8fafc;
  border: 1px solid #e5e7eb;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;

  &:hover {
    border-color: #93c5fd;
  }
}

.ship-title {
  font-size: 13px;
  font-weight: 600;
  color: #111827;
}

.ship-meta {
  font-size: 11.5px;
  color: #6b7280;
  margin-top: 2px;

  strong {
    color: #1677ff;
  }
}

.ship-action {
  display: inline-flex;
  align-items: center;
  font-size: 12px;
  color: #1677ff;
  font-weight: 500;
  white-space: nowrap;
}

.param-panel {
  margin: 0 14px 10px;
  padding: 10px 12px;
  background: #f9fafb;
  border-radius: 8px;
  font-size: 12px;
  color: #374151;

  &.row-between {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
}

.param-title-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 12px;
  color: #374151;
}

.param-muted {
  font-size: 11px;
  color: #6b7280;
}

.coast-speed-row {
  flex-wrap: wrap;
  gap: 4px 10px;
  margin-bottom: 4px;
}

.coast-speed-controls {
  display: flex;
  align-items: center;
  gap: 6px;
}

.coast-speed,
.coast-speed-unit {
  min-height: 36px;
  padding: 4px 8px;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #fff;
  color: #0f172a;
  font-size: 16px;
}

.coast-speed {
  width: 7.5rem;
}

.seg-group {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
}

.seg-btn {
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #4b5563;
  font-size: 11.5px;
  padding: 5px 4px;
  border-radius: 6px;
  cursor: pointer;

  &.active {
    background: #1677ff;
    border-color: #1677ff;
    color: #ffffff;
    font-weight: 500;
  }
}

.route-result {
  padding: 12px 14px 14px;
  border-top: 1px solid #f0f2f5;
}

.result-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}

.result-time {
  font-size: 20px;
  font-weight: 700;
  color: #111827;
  line-height: 1.2;
}

.result-sub {
  font-size: 12px;
  color: #6b7280;
  margin-top: 3px;
}

.status-tag {
  font-size: 11.5px;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 5px;
  white-space: nowrap;

  &.ok {
    background: #ecfdf5;
    color: #059669;
  }
  &.warn {
    background: #fef2f2;
    color: #dc2626;
  }
}

.dv-block {
  margin-top: 10px;
  padding: 10px 12px;
  background: #f9fafb;
  border-radius: 8px;
}

.dv-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #374151;
}

.txt-ok {
  color: #059669;
  font-weight: 600;
}

.txt-warn {
  color: #dc2626;
  font-weight: 600;
}

.dv-bar {
  height: 6px;
  background: #e5e7eb;
  border-radius: 999px;
  overflow: hidden;
  margin: 6px 0;
}

.dv-bar-fill {
  height: 100%;
  border-radius: 999px;

  &.ok {
    background: #10b981;
  }
  &.warn {
    background: #ef4444;
  }
}

.dv-caption {
  font-size: 11.5px;
  color: #6b7280;
}

.details-toggle {
  margin-top: 10px;
  padding: 8px 4px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12.5px;
  font-weight: 500;
  color: #374151;
  cursor: pointer;
  border-top: 1px solid #f3f4f6;

  &:hover {
    color: #1677ff;
  }
}

.details-body {
  padding-bottom: 6px;
}

.note-item {
  font-size: 12px;
  color: #1e40af;
  background: #eff6ff;
  padding: 7px 10px;
  border-radius: 6px;
  line-height: 1.45;
  margin-bottom: 8px;
}

.step-row {
  display: flex;
  gap: 8px;
  padding: 6px 0;
  border-bottom: 1px solid #f3f4f6;

  &:last-child {
    border-bottom: none;
  }
}

.step-idx {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #eff6ff;
  color: #1677ff;
  font-size: 11px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  margin-top: 2px;
}

.step-name {
  font-size: 12.5px;
  font-weight: 500;
  color: #111827;
}

.step-desc {
  font-size: 11.5px;
  color: #6b7280;
  margin-top: 2px;
  line-height: 1.4;
}

/* ==================== BUTTONS ==================== */
.btn-primary {
  border: none;
  background: #1677ff;
  color: #ffffff;
  height: 40px;
  padding: 0 16px;
  border-radius: 8px;
  font-size: 13.5px;
  font-weight: 600;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;

  &:hover {
    background: #0958d9;
  }

  &.full-w {
    width: 100%;
  }
  &.map-btn-compact {
    height: 30px;
    padding: 0 10px;
    font-size: 12px;
  }
}

.btn-outline {
  border: 1px solid #d1d5db;
  background: #ffffff;
  color: #374151;
  height: 36px;
  padding: 0 12px;
  border-radius: 8px;
  font-size: 12.5px;
  font-weight: 500;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    border-color: #1677ff;
    color: #1677ff;
  }

  &.map-btn-compact {
    height: 30px;
    padding: 0 10px;
    font-size: 12px;
  }
}

.btn-danger {
  border: none;
  background: #ef4444;
  color: #ffffff;
  height: 36px;
  padding: 0 14px;
  border-radius: 8px;
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    background: #dc2626;
  }
}

/* ==================== ACTIVE NAV HUD ==================== */
.nav-header-banner {
  background: #1677ff;
  color: #ffffff;
  padding: 14px 16px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.nav-step-title {
  font-size: 14.5px;
  font-weight: 600;
}

.nav-step-sub {
  font-size: 12px;
  opacity: 0.9;
  margin-top: 2px;
}

.nav-section {
  padding: 14px;
}

.progress-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #6b7280;
  margin-bottom: 6px;
}

.nav-timeline {
  appearance: none;
  display: block;
  width: 100%;
  height: 28px;
  margin: 0;
  background: transparent;
  cursor: pointer;
  touch-action: none;

  &::-webkit-slider-runnable-track {
    height: 6px;
    border-radius: 999px;
    background: linear-gradient(to right, #1677ff var(--progress), #e5e7eb var(--progress));
  }

  &::-webkit-slider-thumb {
    appearance: none;
    width: 16px;
    height: 16px;
    margin-top: -5px;
    border-radius: 50%;
    background: #1677ff;
    border: 2px solid #fff;
    box-shadow: 0 0 0 1px #1677ff;
  }

  &::-moz-range-track {
    height: 6px;
    border-radius: 999px;
    background: #e5e7eb;
  }

  &::-moz-range-progress {
    height: 6px;
    border-radius: 999px;
    background: #1677ff;
  }

  &::-moz-range-thumb {
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #1677ff;
    border: 2px solid #fff;
    box-shadow: 0 0 0 1px #1677ff;
  }
}

.metric-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 8px;
}

.metric-box {
  background: #f9fafb;
  border-radius: 8px;
  padding: 8px 10px;

  &.span-2 {
    grid-column: span 2;
  }
}

.metric-k {
  font-size: 11px;
  color: #6b7280;
}

.metric-v {
  font-size: 13.5px;
  font-weight: 600;
  color: #111827;
  margin-top: 2px;

  &.primary {
    color: #1677ff;
  }
  &.success {
    color: #059669;
  }
}

.nav-toggle-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
  margin-top: 12px;
}

.nav-action-row {
  display: flex;
  gap: 8px;
  margin-top: 12px;
}

.flex-1 {
  flex: 1;
}

/* ==================== TOP BAR RIGHT (PILLS + REFERENCE FRAME) ==================== */
.top-bar-right {
  position: absolute;
  top: 16px;
  left: 380px;
  right: 16px;
  z-index: 30;
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  pointer-events: none;
}

.cat-pill-group {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  pointer-events: auto;
}

.white-pill {
  border: none;
  background: rgba(255, 255, 255, 0.94);
  color: #1f2937;
  font-size: 12.5px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 999px;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.18);
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;

  &:hover {
    background: #ffffff;
    color: #1677ff;
  }
}

.frame-card {
  position: relative;
  pointer-events: auto;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 4px 6px 4px 12px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 999px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.2);
}

.more-btn {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.frame-dropdown {
  position: absolute;
  top: 42px;
  right: 0;
  width: 310px;
  max-height: 400px;
  overflow-y: auto;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.26);
  padding: 8px;
  z-index: 60;
}

.frame-drop-title {
  font-size: 11px;
  font-weight: 600;
  color: #9ca3af;
  padding: 4px 8px 6px;
}

.frame-drop-row {
  padding: 7px 10px;
  border-radius: 8px;
  cursor: pointer;

  &:hover {
    background: #f3f4f6;
  }

  &.active {
    background: #eff6ff;
    .fd-name {
      color: #1677ff;
    }
  }
}

.fd-name {
  font-size: 13px;
  font-weight: 600;
  color: #111827;
}

.fd-desc {
  font-size: 11px;
  color: #6b7280;
  margin-top: 2px;
  line-height: 1.4;
}

.frame-label {
  font-size: 12px;
  font-weight: 600;
  color: #6b7280;
}

.frame-seg {
  display: flex;
  gap: 2px;
}

.frame-item {
  border: none;
  background: transparent;
  color: #374151;
  font-size: 12px;
  padding: 4px 9px;
  border-radius: 999px;
  cursor: pointer;

  &:hover {
    background: #f3f4f6;
  }

  &.active {
    background: #1677ff;
    color: #ffffff;
    font-weight: 500;
  }
}

/* ==================== RIGHT VERTICAL TOOLBAR ==================== */
.right-map-tools {
  position: absolute;
  right: 16px;
  top: 50%;
  transform: translateY(-50%);
  z-index: 30;
  display: flex;
  flex-direction: column;
  padding: 4px;
  background: rgba(255, 255, 255, 0.95);
  border-radius: 10px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.22);
}

.tool-group {
  display: contents;
}

.tool-item {
  width: 42px;
  padding: 7px 2px;
  border: none;
  background: transparent;
  color: #4b5563;
  border-radius: 7px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  font-size: 10.5px;
  cursor: pointer;

  &:hover {
    background: #f3f4f6;
    color: #111827;
  }

  &.active {
    color: #1677ff;
    background: #eff6ff;
    font-weight: 600;
  }
}

.tool-divider {
  height: 1px;
  background: #e5e7eb;
  margin: 3px 6px;
}

.display-popover {
  position: absolute;
  right: 54px;
  top: 50%;
  transform: translateY(-50%);
  width: 224px;
  padding: 12px 14px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.28);
  border: 1px solid #e5e7eb;
  z-index: 65;
}

.dp-head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 13px;
  font-weight: 600;
  color: #111827;
  padding-bottom: 8px;
  margin-bottom: 8px;
  border-bottom: 1px solid #f0f2f5;
}

.dp-reset {
  border: none;
  background: #f3f4f6;
  color: #4b5563;
  font-size: 11px;
  padding: 2px 8px;
  border-radius: 5px;
  cursor: pointer;

  &:hover {
    color: #1677ff;
    background: #eff6ff;
  }
}

.dp-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  color: #4b5563;

  strong {
    color: #111827;
  }
}

/* ==================== BOTTOM CONTINUOUS SCALE BAR ==================== */
.bottom-status-bar {
  position: absolute;
  bottom: 16px;
  left: 380px;
  max-width: calc(100vw - 700px);
  z-index: 28;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 5px 12px;
  background: rgba(255, 255, 255, 0.94);
  border-radius: 10px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.2);
  font-size: 12px;
  color: #374151;
  white-space: nowrap;
  overflow: hidden;
}

.time-warp-controls {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.tw-btn {
  border: none;
  background: #f3f4f6;
  color: #1f2937;
  width: 24px;
  height: 24px;
  border-radius: 6px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;

  &:hover {
    background: #e5e7eb;
    color: #1677ff;
  }
}

.tw-date {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  border: 0;
  background: transparent;
  cursor: pointer;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  font-weight: 600;
  color: #111827;
}

.mission-playback {
  position: absolute;
  z-index: 33;
  left: 50%;
  bottom: 76px;
  transform: translateX(-50%);
  width: min(460px, calc(100% - 24px));
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 10px;
  border-radius: 10px;
  background: #fff;
  box-shadow: 0 4px 16px rgb(0 0 0 / 30%);

  input {
    flex: 1;
    min-width: 40px;
  }

  button {
    min-height: 34px;
    border: 0;
    background: transparent;
    cursor: pointer;
    white-space: nowrap;
  }
}

@media (max-width: 820px), (pointer: coarse) and (max-height: 540px) {
  .mission-playback {
    bottom: calc(var(--map-bottom, 8px) + 56px);
  }
  .tw-date { min-height: 44px; }
}

.scale-readout {
  display: inline-flex;
  align-items: center;
  gap: 7px;
}

.scale-bar-line {
  width: 44px;
  height: 6px;
  border-left: 1.5px solid #111827;
  border-right: 1.5px solid #111827;
  border-bottom: 1.5px solid #111827;
}

.scale-val {
  font-weight: 600;
  color: #111827;
}

.status-sep {
  width: 1px;
  height: 12px;
  background: #d1d5db;
}

.status-meta {
  color: #6b7280;
}

/* ==================== BOTTOM-RIGHT INSPECTOR CARD ==================== */
.inspector-card {
  position: absolute;
  right: 16px;
  bottom: 16px;
  width: 296px;
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  overscroll-behavior: contain;
  z-index: 32;
  padding: 14px;
  background: #ffffff;
  border-radius: 12px;
  box-shadow: 0 8px 28px rgba(0, 0, 0, 0.26);
}

.insp-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.insp-head-actions {
  display: flex;
  align-items: center;
  gap: 4px;
}

.insp-icon-btn {
  border: 1px solid #e2e8f0;
  background: #f8fafc;
  color: #64748b;
  height: 26px;
  padding: 0 7px;
  border-radius: 999px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 3px;
  transition: all 0.14s;

  &:hover {
    background: #eff6ff;
    color: #1677ff;
    border-color: #bfdbfe;
  }

  &.active {
    background: #fef3c7;
    color: #d97706;
    border-color: #fcd34d;
  }
}

.insp-comments-toggle {
  margin-top: 10px;
  width: 100%;
  padding: 8px 0 0;
  border: 0;
  border-top: 1px solid #e2e8f0;
  background: transparent;
  text-align: left;
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 12px;
  font-weight: 600;
  color: #334155;
  cursor: pointer;

  &:hover {
    color: #1677ff;
  }
}

.insp-comments-box {
  margin-top: 8px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.cm-compose {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cm-compose-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
}

.cm-input-author {
  flex: 1;
  min-width: 0;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 4px 8px;
  font-size: 11.5px;
  outline: none;
  color: #0f172a;
  background: #f8fafc;
}

.cm-stars {
  display: flex;
  gap: 2px;
}

.cm-star-btn {
  border: none;
  background: transparent;
  padding: 0 1px;
  font-size: 14px;
  color: #cbd5e1;
  cursor: pointer;

  &.on {
    color: #f59e0b;
  }
}

.cm-compose-row {
  display: flex;
  gap: 6px;
}

.cm-input-text {
  flex: 1;
  min-width: 0;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  padding: 5px 8px;
  font-size: 12px;
  outline: none;
  color: #0f172a;
  background: #ffffff;

  &:focus {
    border-color: #1677ff;
  }
}

.cm-empty {
  font-size: 11.5px;
  color: #94a3b8;
  text-align: center;
  padding: 8px 0;
}

.cm-list {
  max-height: 170px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.cm-item {
  padding: 6px 8px;
  border-radius: 8px;
  background: #f8fafc;
  border: 1px solid #f1f5f9;
}

.cm-item-head {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  color: #475569;
  margin-bottom: 3px;
}

.cm-item-stars {
  color: #f59e0b;
  font-size: 10px;
}

.cm-item-ship {
  color: #0284c7;
  font-size: 10px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 110px;
}

.cm-like-btn {
  margin-left: auto;
  border: none;
  background: transparent;
  color: #64748b;
  font-size: 11px;
  cursor: pointer;
  display: inline-flex;
  align-items: center;
  gap: 2px;

  &:hover {
    color: #1677ff;
  }
}

.cm-item-body {
  font-size: 12px;
  color: #1e293b;
  line-height: 1.4;
  word-break: break-word;
}

.insp-name {
  font-size: 15px;
  font-weight: 600;
  color: #111827;
}

.insp-en {
  font-size: 12px;
  color: #6b7280;
}

.close-x {
  border: none;
  background: transparent;
  color: #9ca3af;
  cursor: pointer;

  &:hover {
    color: #111827;
  }
}

.messier-catalog {
  width: min(460px, 100%);

  h2 {
    margin: 0;
    font-size: 19px;
    line-height: 1.4;
  }
}

.messier-thumb {
  width: 60px;
  height: 44px;
  border-radius: 5px;
  object-fit: cover;
  background: #0f172a;
}

.messier-observation {
  margin: 8px 0;

  img {
    display: block;
    width: 100%;
    max-height: 180px;
    object-fit: contain;
    background: #080b12;
    border-radius: 6px;
  }

  figcaption {
    margin-top: 4px;
    font-size: 10px;
    color: #475569;
  }
}

.insp-note {
  font-size: 12px;
  color: #4b5563;
  margin-top: 6px;
  line-height: 1.45;
}

.insp-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 8px;

  span {
    font-size: 11px;
    padding: 2px 7px;
    border-radius: 4px;
    background: #f3f4f6;
    color: #4b5563;
  }
}

.insp-coord {
  margin-top: 8px;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 11px;
  color: #6b7280;
}

.insp-btns {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 6px;
  margin-top: 10px;
}

// Long fictional body names need wider chips than the 3-column default.
.insp-btns--fiction {
  grid-template-columns: repeat(auto-fit, minmax(116px, 1fr));
  max-height: 240px;
  overflow-y: auto;
  overscroll-behavior: contain;

  .map-btn-compact {
    min-width: 0;
    height: auto;
    min-height: 30px;
    padding: 7px 6px;
    line-height: 1.25;
    white-space: normal;
    overflow-wrap: anywhere;
    text-align: center;
  }
}

.insp-list-toggle {
  display: block;
  width: 100%;
  margin: 6px 0 2px;
  padding: 5px 0;
  border: 0;
  background: transparent;
  color: #1677ff;
  font-size: 12px;
  text-align: center;
  cursor: pointer;

  &:hover {
    text-decoration: underline;
  }
}

.insp-quick-actions {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
  margin: 10px 0;

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 5px;
    min-height: 34px;
  }

  button:disabled {
    opacity: 0.55;
    cursor: default;
  }

  @media (pointer: coarse), (max-width: 820px) {
    button { min-height: 44px; }
  }
}

/* ==================== KSP-STYLE RIGHT-CLICK CONTEXT MENU ==================== */
.ksp-context-menu {
  position: fixed;
  z-index: 80;
  width: 216px;
  max-width: calc(100vw - 16px);
  max-height: calc(100dvh - 16px);
  overflow: auto;
  padding: 6px;
  background: #ffffff;
  border-radius: 10px;
  box-shadow: 0 12px 32px rgba(0, 0, 0, 0.3);
  border: 1px solid #e5e7eb;
}

.context-backdrop {
  position: fixed;
  inset: 0;
  z-index: 79;
  border: 0;
  background: rgb(3 6 13 / 45%);
}

.ksp-context-menu.touch-menu {
  inset: auto max(8px, env(safe-area-inset-right)) max(8px, env(safe-area-inset-bottom)) max(8px, env(safe-area-inset-left)) !important;
  width: min(440px, calc(100% - 16px - env(safe-area-inset-left) - env(safe-area-inset-right)));
  margin-inline: auto;
  max-height: 75dvh;
  padding: 8px;
  border-radius: 16px;
  overscroll-behavior: contain;

  .ctx-header {
    position: sticky;
    top: 0;
    background: #fff;
    padding-right: 48px;
  }

  .ctx-item {
    min-height: 44px;
  }
}

.ctx-close,
.sheet-header button {
  min-width: 44px;
  min-height: 44px;
  padding: 0;
  border: 0;
  background: transparent;
  color: #475569;
  cursor: pointer;
}

.ctx-close {
  position: absolute;
  top: 0;
  right: 0;
}

.sheet-header {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  justify-content: space-between;
  align-items: center;
  background: #fff;
}

.ctx-header {
  padding: 6px 10px 8px;
  border-bottom: 1px solid #f0f2f5;
  margin-bottom: 4px;
}

.ctx-name {
  font-size: 13.5px;
  font-weight: 600;
  color: #111827;
}

.ctx-sub {
  font-size: 11px;
  color: #6b7280;
  margin-top: 1px;
}

.ctx-item {
  width: 100%;
  border: none;
  background: transparent;
  padding: 7px 10px;
  border-radius: 7px;
  display: flex;
  align-items: center;
  gap: 9px;
  font-size: 12.5px;
  font-weight: 500;
  color: #1f2937;
  cursor: pointer;
  text-align: left;

  &:hover {
    background: #eff6ff;
    color: #1677ff;
  }
}

.ctx-divider {
  height: 1px;
  background: #f0f2f5;
  margin: 4px 6px;
}

/* ==================== MOBILE RESPONSIVE (AMAP / APPLE MAPS BOTTOM-SHEET UX) ==================== */
@media (max-width: 820px), (pointer: coarse) and (max-height: 540px) {
  .map-page {
    --map-left: max(8px, env(safe-area-inset-left));
    --map-right: max(8px, env(safe-area-inset-right));
    --map-top: max(8px, env(safe-area-inset-top));
    --map-bottom: max(8px, env(safe-area-inset-bottom));
  }

  .left-dock {
    top: var(--map-top);
    left: var(--map-left);
    right: var(--map-right);
    bottom: auto;
    width: auto;
    gap: 0;
  }

  .search-card {
    height: 48px;
    border-radius: 999px;
  }

  .search-input {
    font-size: 16px;
  }

  .search-dropdown {
    max-height: 46dvh;
    overscroll-behavior: contain;
  }

  .search-row {
    min-height: 50px;
  }

  .result-action,
  .collapse-btn {
    min-width: 44px;
    min-height: 44px;
  }

  .planner-card {
    position: absolute;
    top: calc(100dvh - var(--map-top) - var(--map-bottom) - 58px);
    left: 0;
    right: 0;
    max-height: 48dvh;
    transform: translateY(-100%);
    border-radius: 16px;
    overscroll-behavior: contain;
    box-shadow: 0 -6px 28px rgba(0, 0, 0, 0.28);
  }

  .top-bar-right {
    top: calc(var(--map-top) + 54px);
    left: var(--map-left);
    right: var(--map-right);
    flex-wrap: nowrap;
    align-items: center;
    gap: 8px;

    &:has(.frame-dropdown) {
      z-index: 36;
    }
  }

  .cat-pill-group {
    flex-wrap: nowrap;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .white-pill {
    min-height: 40px;
    padding: 4px 10px;
    font-size: 12px;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .frame-card {
    flex: 0 0 auto;
    padding: 0 4px;
  }

  .frame-label,
  .frame-item:not(.more-btn) {
    display: none;
  }

  .frame-item {
    min-height: 40px;
    padding: 4px 6px;
    font-size: 11.5px;
    white-space: nowrap;
    flex-shrink: 0;
  }

  .frame-dropdown {
    top: calc(100% + 4px);
    right: 0;
    width: min(310px, calc(100vw - var(--map-left) - var(--map-right)));
    max-height: min(52dvh, 400px);
    overscroll-behavior: contain;
  }

  .right-map-tools {
    right: var(--map-right);
    top: calc(var(--map-top) + 102px);
    transform: none;
    padding: 3px;

    &:has(.is-open, .display-popover) {
      z-index: 36;
    }
  }

  .tool-group {
    display: none;
    position: absolute;
    top: 0;
    right: calc(100% + 6px);
    grid-template-columns: repeat(4, minmax(44px, 1fr));
    max-height: calc(100dvh - var(--map-top) - var(--map-bottom) - 158px);
    overflow: auto;
    overscroll-behavior: contain;
    padding: 4px;
    background: #ffffff;
    border-radius: 12px;
    box-shadow: 0 4px 16px rgb(0 0 0 / 22%);

    &.is-open {
      display: grid;
    }
  }

  .tool-divider {
    display: none;
  }

  .display-popover {
    top: 0;
    right: calc(100% + 6px);
    transform: none;
    width: min(260px, calc(100vw - var(--map-left) - var(--map-right) - 56px));
    max-height: calc(100dvh - var(--map-top) - var(--map-bottom) - 158px);
    overflow: auto;
    overscroll-behavior: contain;
  }

  .tool-item {
    width: 44px;
    min-height: 44px;
    justify-content: center;
    padding: 4px 2px;
    font-size: 9.5px;
  }

  .bottom-status-bar {
    left: var(--map-left);
    right: var(--map-right);
    bottom: var(--map-bottom);
    max-width: none;
    justify-content: space-between;
    padding: 0 8px;
    height: 50px;
    font-size: 11px;
    overflow-x: auto;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .status-meta,
  .status-sep {
    display: none;
  }

  .tw-btn {
    min-height: 44px;
    min-width: 44px;
  }

  .inspector-card {
    left: var(--map-left);
    right: var(--map-right);
    bottom: calc(var(--map-bottom) + 58px);
    width: auto;
    max-height: 48dvh;
    overflow-y: auto;
    overscroll-behavior: contain;
  }
}

@media (max-width: 820px) and (max-height: 540px), (pointer: coarse) and (max-height: 540px) {
  .top-bar-right {
    right: calc(var(--map-right) + 58px);
  }

  .right-map-tools {
    top: calc(var(--map-top) + 50px);
  }

  .tool-group,
  .display-popover {
    top: calc(100% + 4px);
    right: 0;
  }
}
</style>
