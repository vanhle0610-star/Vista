import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  Image,
  ImageBackground,
  SafeAreaView,
} from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path, Rect, Circle } from 'react-native-svg';
import { AppText } from '../../../components/ui/AppText';
import { ErrorState, LoadingState, EmptyState } from '../../../components/feedback/States';
import { api, apiErrorMessage } from '../../../services/api/client';
import { tokens } from '../../../theme/tokens';
import { useFavorites } from '../../favorites';

const HERO_BANNER_URI =
  'https://images.unsplash.com/photo-1528127269322-539801943592?auto=format&fit=crop&w=1200&q=80';

export interface DestinationSummary {
  id: string;
  name: string;
  province: string;
  category: string;
  imageUrl?: string | null;
  priceMin?: number | null;
  priceMax?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  status: string;
}

export interface DestinationPage {
  items: DestinationSummary[];
  page: number;
  size: number;
  total: number;
}

const PROVINCE_FILTERS = [
  'Tất cả',
  'Hà Nội',
  'Đà Nẵng',
  'Hồ Chí Minh',
  'Thừa Thiên Huế',
  'Quảng Nam',
  'Quảng Ninh',
  'Ninh Bình',
  'Hải Phòng',
  'Cần Thơ',
  'Lâm Đồng',
];

const CATEGORY_FILTERS = [
  'Tất cả',
  'Văn hóa',
  'Lịch sử',
  'Thiên nhiên',
  'Biển',
  'Tâm linh',
  'Nghỉ dưỡng',
  'Ẩm thực',
  'Sinh thái',
];

interface PriceFilterOption {
  label: string;
  value: number | null;
}

const PRICE_FILTERS: PriceFilterOption[] = [
  { label: 'Tất cả giá', value: null },
  { label: 'Miễn phí (0đ)', value: 0 },
  { label: '≤ 100k', value: 100000 },
  { label: '≤ 300k', value: 300000 },
  { label: '≤ 500k', value: 500000 },
  { label: '≤ 1 triệu', value: 1000000 },
];

interface SortOption {
  label: string;
  key: string;
  sortBy?: string;
  sortDir?: 'asc' | 'desc';
}

const SORT_OPTIONS: SortOption[] = [
  { label: 'Mới nhất', key: 'default' },
  { label: 'Giá thấp → cao', key: 'price_asc', sortBy: 'priceMin', sortDir: 'asc' },
  { label: 'Giá cao → thấp', key: 'price_desc', sortBy: 'priceMin', sortDir: 'desc' },
  { label: 'Tên A → Z', key: 'name_asc', sortBy: 'name', sortDir: 'asc' },
];

function normalizeDestinationImageUri(url?: string | null): string {
  if (!url || !url.startsWith('http')) {
    return 'https://images.unsplash.com/photo-1528127269322-539801943592?w=800&q=80';
  }
  return url.replace('://thumb.wikimedia.org/', '://upload.wikimedia.org/');
}

export function DiscoverScreen() {
  const [searchInput, setSearchInput] = useState('');
  const [keyword, setKeyword] = useState('');
  const [selectedProvince, setSelectedProvince] = useState('Tất cả');
  const [selectedCategory, setSelectedCategory] = useState('Tất cả');
  const [selectedPriceMax, setSelectedPriceMax] = useState<number | null>(null);
  const [selectedSortKey, setSelectedSortKey] = useState<string>('default');
  const { isFavorite, toggleFavorite } = useFavorites();

  const hasActiveFilter = Boolean(
    keyword ||
      selectedProvince !== 'Tất cả' ||
      selectedCategory !== 'Tất cả' ||
      selectedPriceMax !== null ||
      selectedSortKey !== 'default'
  );

  const activeSort = SORT_OPTIONS.find((s) => s.key === selectedSortKey) || SORT_OPTIONS[0];

  const { data, isPending, isError, error, refetch } = useQuery<DestinationPage>({
    queryKey: ['destinations', keyword, selectedProvince, selectedCategory, selectedPriceMax, selectedSortKey],
    queryFn: async () => {
      const params: Record<string, string | number> = { size: 50 };
      if (keyword.trim()) {
        params.keyword = keyword.trim();
      }
      if (selectedProvince !== 'Tất cả') {
        params.province = selectedProvince;
      }
      if (selectedCategory !== 'Tất cả') {
        params.category = selectedCategory;
      }
      if (selectedPriceMax !== null) {
        params.priceMax = selectedPriceMax;
      }
      if (activeSort.sortBy) {
        params.sortBy = activeSort.sortBy;
      }
      if (activeSort.sortDir) {
        params.sortDir = activeSort.sortDir;
      }

      const res = await api.get<DestinationPage>('/destinations', { params });
      return res.data;
    },
  });

  const handleSearchSubmit = () => {
    setKeyword(searchInput.trim());
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setKeyword('');
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setKeyword('');
    setSelectedProvince('Tất cả');
    setSelectedCategory('Tất cả');
    setSelectedPriceMax(null);
    setSelectedSortKey('default');
  };

  const formatPrice = (min?: number | null, max?: number | null) => {
    if (min === null || min === undefined || max === null || max === undefined) {
      return 'Chưa có thông tin giá vé';
    }
    if (min === 0 && max === 0) {
      return 'Miễn phí vé vào cổng';
    }
    if (min === max) {
      return `${min.toLocaleString('vi-VN')} đ`;
    }
    return `${min.toLocaleString('vi-VN')} đ – ${max.toLocaleString('vi-VN')} đ`;
  };

  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* 1. Atmospheric Hero Banner */}
        <ImageBackground
          source={{ uri: HERO_BANNER_URI }}
          style={styles.heroBanner}
          imageStyle={styles.heroBannerImage}
          resizeMode="cover"
        >
          <LinearGradient
            colors={['rgba(10, 37, 64, 0.42)', 'rgba(10, 37, 64, 0.48)', 'rgba(244, 248, 251, 0.92)', '#F4F8FB']}
            locations={[0, 0.58, 0.88, 1]}
            style={styles.heroOverlay}
          >
            {/* Top Bar: Logo + Bell & Avatar */}
            <View style={styles.topBar}>
              <View style={styles.brandRow}>
                <View style={styles.logoMark}>
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M3 17L9 8L14 14L17.5 10L21 17H3Z"
                      fill="#ffffff"
                      opacity={0.95}
                    />
                    <Path
                      d="M2 19.5C5 18 8 21 12 19.5C16 18 19 21 22 19.5"
                      stroke="#7dd3fc"
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                  </Svg>
                </View>
                <Text style={styles.brandText}>VISTA</Text>
              </View>

              <View style={styles.topBarActions}>
                <TouchableOpacity
                  style={styles.bellButton}
                  onPress={() => router.push('/(tabs)/trips')}
                  accessibilityLabel="Thông báo"
                  activeOpacity={0.8}
                >
                  <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
                    <Path
                      d="M18 8A6 6 0 0 0 6 8C6 15 3 17 3 17H21C21 17 18 15 18 8Z"
                      stroke="#ffffff"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <Path
                      d="M13.73 21A2 2 0 0 1 10.27 21"
                      stroke="#ffffff"
                      strokeWidth={2}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </Svg>
                </TouchableOpacity>

                <TouchableOpacity
                  style={styles.avatarButton}
                  onPress={() => router.push('/(tabs)/profile')}
                  accessibilityLabel="Hồ sơ cá nhân"
                  activeOpacity={0.85}
                >
                  <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
                    <Circle cx={12} cy={8} r={4} stroke="#0284c7" strokeWidth={2} />
                    <Path
                      d="M4 20C4 16.6863 7.58172 14 12 14C16.4183 14 20 16.6863 20 20"
                      stroke="#0284c7"
                      strokeWidth={2}
                      strokeLinecap="round"
                    />
                  </Svg>
                </TouchableOpacity>
              </View>
            </View>

            {/* Hero Title & Subtitle */}
            <View style={styles.heroTextBox}>
              <AppText style={styles.mainTitle}>Khám phá Việt Nam</AppText>
              <AppText style={styles.subTitle}>
                Tìm kiếm địa danh nổi tiếng, di tích lịch sử và danh lam thắng cảnh trên khắp mọi miền đất nước.
              </AppText>
            </View>
          </LinearGradient>
        </ImageBackground>

        {/* 2. Floating Search Bar */}
        <View style={styles.searchBarContainer}>
          <Svg width={19} height={19} viewBox="0 0 24 24" fill="none" style={styles.searchIcon}>
            <Path
              d="M 21 21 L 16.65 16.65 M 19 11 A 8 8 0 1 1 3 11 A 8 8 0 0 1 19 11 Z"
              stroke="#475569"
              strokeWidth="2.1"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
          <TextInput
            style={styles.searchInput}
            placeholder="Tìm tên địa điểm, di tích, bãi biển..."
            placeholderTextColor="#94a3b8"
            value={searchInput}
            onChangeText={setSearchInput}
            onSubmitEditing={handleSearchSubmit}
            returnKeyType="search"
          />
          {searchInput.length > 0 && (
            <TouchableOpacity onPress={handleClearSearch} style={styles.clearBtn}>
              <Text style={styles.clearBtnText}>✕</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity style={styles.searchBtn} onPress={handleSearchSubmit} activeOpacity={0.85}>
            <Text style={styles.searchBtnText}>Tìm</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.bodyContainer}>
          {/* 3. Bộ lọc Đa Tiêu Chí (Tỉnh/Thành, Thể loại, Mức giá) */}
          <View style={styles.filterSection}>
            {/* Lọc theo Tỉnh/Thành */}
            <View style={styles.filterGroup}>
              <View style={styles.filterLabelRow}>
                <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                  <Path
                    d="M12 21C12 21 5 13.5 5 8.5C5 4.63401 8.13401 1.5 12 1.5C15.866 1.5 19 4.63401 19 8.5C19 13.5 12 21 12 21Z"
                    fill="#1e293b"
                  />
                  <Circle cx={12} cy={8.5} r={2.5} fill="#ffffff" />
                </Svg>
                <Text style={styles.filterGroupLabel}>Tỉnh / Thành phố:</Text>
              </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}
          >
            {PROVINCE_FILTERS.map((prov) => {
              const isSelected = selectedProvince === prov;
              return (
                <TouchableOpacity
                  key={prov}
                  style={[styles.filterChip, isSelected && styles.filterChipActive]}
                  onPress={() => setSelectedProvince(prov)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                    {prov}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Lọc theo Thể loại */}
        <View style={styles.filterGroup}>
          <View style={styles.filterLabelRow}>
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
              <Rect x={3} y={3} width={8} height={8} rx={1.5} fill="#1e293b" />
              <Rect x={13} y={3} width={8} height={8} rx={1.5} fill="#1e293b" />
              <Rect x={3} y={13} width={8} height={8} rx={1.5} fill="#1e293b" />
              <Rect x={13} y={13} width={8} height={8} rx={1.5} fill="#1e293b" />
            </Svg>
            <Text style={styles.filterGroupLabel}>Chủ đề / Danh mục:</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}
          >
            {CATEGORY_FILTERS.map((cat) => {
              const isSelected = selectedCategory === cat;
              return (
                <TouchableOpacity
                  key={cat}
                  style={[styles.filterChip, isSelected && styles.filterChipCategoryActive]}
                  onPress={() => setSelectedCategory(cat)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && styles.filterChipTextActive,
                    ]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Lọc theo Mức giá tối đa */}
        <View style={styles.filterGroup}>
          <View style={styles.filterLabelRow}>
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
              <Path
                d="M20.59 13.41L13.42 20.58C13.05 20.95 12.55 21.16 12.02 21.16C11.49 21.16 10.99 20.95 10.62 20.58L2 12V2H12L20.59 10.59C21.37 11.37 21.37 12.63 20.59 13.41Z"
                fill="#1e293b"
              />
              <Circle cx={7} cy={7} r={1.6} fill="#ffffff" />
            </Svg>
            <Text style={styles.filterGroupLabel}>Ngân sách vé tối đa:</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}
          >
            {PRICE_FILTERS.map((p) => {
              const isSelected = selectedPriceMax === p.value;
              return (
                <TouchableOpacity
                  key={p.label}
                  style={[styles.filterChip, isSelected && styles.filterChipPriceActive]}
                  onPress={() => setSelectedPriceMax(p.value)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && styles.filterChipTextActive,
                    ]}
                  >
                    {p.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Sắp xếp kết quả */}
        <View style={styles.filterGroup}>
          <View style={styles.filterLabelRow}>
            <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
              <Path
                d="M3 6H21M6 12H18M10 18H14"
                stroke="#1e293b"
                strokeWidth={2.2}
                strokeLinecap="round"
              />
            </Svg>
            <Text style={styles.filterGroupLabel}>Sắp xếp theo:</Text>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.filterChipsRow}
          >
            {SORT_OPTIONS.map((s) => {
              const isSelected = selectedSortKey === s.key;
              return (
                <TouchableOpacity
                  key={s.key}
                  style={[styles.filterChip, isSelected && styles.filterChipActive]}
                  onPress={() => setSelectedSortKey(s.key)}
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      isSelected && styles.filterChipTextActive,
                    ]}
                  >
                    {s.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>

        {/* Thanh trạng thái bộ lọc đang kích hoạt */}
        {hasActiveFilter && (
          <View style={styles.activeFilterBar}>
            <Text style={styles.activeFilterBarText}>
              Đang áp dụng bộ lọc tùy chỉnh
            </Text>
            <TouchableOpacity onPress={handleResetFilters} style={styles.resetFilterAction}>
              <Text style={styles.resetFilterActionText}>✕ Đặt lại tất cả</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* 4. Nội dung danh sách */}
      <View style={styles.listSection}>
        {isPending ? (
          <View style={styles.feedbackContainer}>
            <LoadingState label="Đang tải danh sách địa điểm..." />
          </View>
        ) : isError ? (
          <View style={styles.feedbackContainer}>
            <ErrorState
              message={apiErrorMessage(error)}
              onRetry={() => refetch()}
            />
          </View>
        ) : !data || data.items.length === 0 ? (
          <View style={styles.feedbackContainer}>
            <EmptyState message="Không tìm thấy điểm đến nào phù hợp với bộ lọc hiện tại." />
            {hasActiveFilter && (
              <TouchableOpacity
                style={styles.resetFilterBtn}
                onPress={handleResetFilters}
              >
                <Text style={styles.resetFilterText}>Xóa tất cả bộ lọc</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <View style={styles.destinationsGrid}>
            <View style={styles.resultInfoRow}>
              <Text style={styles.resultCountText}>
                Tìm thấy <Text style={{ fontWeight: '800', color: tokens.colors.primary }}>{data.total}</Text> điểm đến xuất bản
              </Text>
            </View>

            {data.items.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={styles.destinationCard}
                onPress={() =>
                  router.push({
                    pathname: '/destination/[id]',
                    params: { id: item.id },
                  })
                }
                activeOpacity={0.88}
              >
                {/* Ảnh địa điểm */}
                <View style={styles.cardMediaBox}>
                  {item.imageUrl ? (
                    <Image
                      source={{ uri: normalizeDestinationImageUri(item.imageUrl) }}
                      style={styles.cardImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.cardImagePlaceholder}>
                      <Text style={styles.placeholderEmoji}>📍</Text>
                    </View>
                  )}
                  <View style={styles.provinceTag}>
                    <Text style={styles.provinceTagText}>{item.province}</Text>
                  </View>
                  <TouchableOpacity
                    style={[styles.cardFavBtn, isFavorite(item.id) && styles.cardFavBtnActive]}
                    onPress={(e) => {
                      e.stopPropagation?.();
                      toggleFavorite(item);
                    }}
                    activeOpacity={0.75}
                  >
                    <Svg width={16} height={16} viewBox="0 0 24 24" fill={isFavorite(item.id) ? '#ef4444' : 'none'}>
                      <Path
                        d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"
                        stroke={isFavorite(item.id) ? '#ef4444' : '#ffffff'}
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </Svg>
                  </TouchableOpacity>
                </View>

                {/* Thông tin */}
                <View style={styles.cardContent}>
                  <View style={styles.categoryBadge}>
                    <Text style={styles.categoryBadgeText}>{item.category}</Text>
                  </View>

                  <Text style={styles.cardTitle} numberOfLines={2}>
                    {item.name}
                  </Text>

                  <View style={styles.priceRow}>
                    <Text style={styles.priceLabel}>Giá vé:</Text>
                    <Text style={styles.priceValue}>
                      {formatPrice(item.priceMin, item.priceMax)}
                    </Text>
                  </View>

                  <View style={styles.cardFooter}>
                    <Text style={styles.viewDetailLink}>Xem chi tiết →</Text>
                  </View>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F4F8FB',
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 24,
  },
  heroBanner: {
    width: '100%',
    minHeight: 230,
    backgroundColor: '#1e4e68',
  },
  heroBannerImage: {
    width: '100%',
    height: '100%',
  },
  heroOverlay: {
    paddingTop: 14,
    paddingHorizontal: 16,
    paddingBottom: 42,
    justifyContent: 'space-between',
    minHeight: 230,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  logoMark: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: '#0284c7',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.35)',
  },
  brandText: {
    color: '#ffffff',
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 1.2,
    textShadowColor: 'rgba(0, 0, 0, 0.25)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  topBarActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bellButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(15, 23, 42, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e0f2fe',
    borderWidth: 2,
    borderColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroTextBox: {
    gap: 4,
  },
  mainTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#ffffff',
    letterSpacing: -0.4,
    textShadowColor: 'rgba(15, 23, 42, 0.35)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 4,
  },
  subTitle: {
    fontSize: 13.5,
    color: 'rgba(255, 255, 255, 0.94)',
    lineHeight: 19,
    textShadowColor: 'rgba(15, 23, 42, 0.3)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ffffff',
    borderRadius: 14,
    paddingLeft: 14,
    paddingRight: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginHorizontal: 16,
    marginTop: -25,
    marginBottom: 14,
    height: 50,
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.08,
    shadowRadius: 14,
    elevation: 4,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: tokens.colors.ink,
    paddingVertical: 8,
  },
  clearBtn: {
    padding: 6,
  },
  clearBtnText: {
    color: '#94a3b8',
    fontSize: 14,
  },
  searchBtn: {
    backgroundColor: '#0284c7',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 10,
    marginLeft: 6,
  },
  searchBtnText: {
    color: '#ffffff',
    fontWeight: '700',
    fontSize: 13.5,
  },
  bodyContainer: {
    paddingHorizontal: 16,
  },
  filterSection: {
    marginBottom: 14,
    gap: 10,
  },
  filterGroup: {
    gap: 6,
  },
  filterLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterGroupLabel: {
    fontSize: 13,
    fontWeight: '700',
    color: '#1e293b',
    letterSpacing: 0.1,
  },
  filterChipsRow: {
    gap: 8,
    paddingVertical: 2,
  },
  filterChip: {
    backgroundColor: '#ffffff',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 3,
    elevation: 1,
  },
  filterChipActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  filterChipCategoryActive: {
    backgroundColor: '#0284c7',
    borderColor: '#0284c7',
  },
  filterChipPriceActive: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  filterChipText: {
    fontSize: 12.5,
    color: '#334155',
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#ffffff',
  },
  activeFilterBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#f8fafc',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    marginTop: 2,
  },
  activeFilterBarText: {
    fontSize: 12,
    color: '#475569',
    fontWeight: '500',
  },
  resetFilterAction: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    backgroundColor: '#fee2e2',
    borderRadius: 6,
  },
  resetFilterActionText: {
    fontSize: 11.5,
    color: '#b91c1c',
    fontWeight: '700',
  },
  listSection: {
    flex: 1,
    paddingBottom: 24,
  },
  feedbackContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  resetFilterBtn: {
    marginTop: 8,
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: '#e0f2fe',
    borderRadius: 8,
  },
  resetFilterText: {
    color: tokens.colors.primary,
    fontWeight: '700',
    fontSize: 13,
  },
  destinationsGrid: {
    gap: 16,
  },
  resultInfoRow: {
    marginBottom: 4,
  },
  resultCountText: {
    fontSize: 13,
    color: tokens.colors.muted,
  },
  destinationCard: {
    backgroundColor: '#ffffff',
    borderRadius: tokens.radius.md,
    borderWidth: 1,
    borderColor: tokens.colors.border,
    overflow: 'hidden',
    shadowColor: '#0f172a',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 10,
    elevation: 3,
  },
  cardMediaBox: {
    height: 160,
    width: '100%',
    backgroundColor: '#e2e8f0',
    position: 'relative',
  },
  cardImage: {
    width: '100%',
    height: '100%',
  },
  cardImagePlaceholder: {
    width: '100%',
    height: '100%',
    backgroundColor: '#bae6fd',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderEmoji: {
    fontSize: 48,
  },
  provinceTag: {
    position: 'absolute',
    top: 10,
    left: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  provinceTagText: {
    color: '#ffffff',
    fontSize: 11,
    fontWeight: '700',
  },
  cardFavBtn: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 10,
  },
  cardFavBtnActive: {
    backgroundColor: '#ffffff',
  },
  cardContent: {
    padding: tokens.spacing.md,
    gap: 6,
  },
  categoryBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  categoryBadgeText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  cardTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: tokens.colors.ink,
    lineHeight: 22,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  priceLabel: {
    fontSize: 12,
    color: tokens.colors.muted,
  },
  priceValue: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.colors.primaryDark,
  },
  cardFooter: {
    borderTopWidth: 1,
    borderTopColor: '#f1f5f9',
    paddingTop: 8,
    marginTop: 4,
    alignItems: 'flex-end',
  },
  viewDetailLink: {
    fontSize: 13,
    fontWeight: '700',
    color: tokens.colors.primary,
  },
});
