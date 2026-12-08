import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../core/theme.dart';
import '../models/models.dart';
import '../services/api.dart';
import '../state/app_state.dart';
import '../widgets/common.dart';
import 'cart_screen.dart';

class ProductDetailScreen extends StatefulWidget {
  final String slug;
  const ProductDetailScreen({super.key, required this.slug});

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  Product? _p;
  List<Product> _related = [];
  String? _error;
  int _qty = 1;
  int _image = 0;
  final Map<String, String> _selected = {};

  @override
  void initState() {
    super.initState();
    Api.instance.product(widget.slug).then((r) {
      if (!mounted) return;
      setState(() {
        _p = r.product;
        _related = r.related;
        _selected.clear();
        for (final a in r.product.attributes.where((a) => a.variation && a.options.isNotEmpty)) {
          ProductAttributeOption? pick;
          for (final o in a.options) {
            final ok = r.product.variations.any((v) => v.enabled && v.stock > 0 && v.attributes[a.name] == o.value);
            if (ok) { pick = o; break; }
          }
          pick ??= a.options.first;
          _selected[a.name] = pick.value;
        }
      });
    }).catchError((e) {
      if (mounted) setState(() => _error = e.toString());
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_error != null) {
      return Scaffold(appBar: AppBar(), body: EmptyState(icon: Icons.error_outline_rounded, title: _error!));
    }
    final p = _p;
    if (p == null) return Scaffold(appBar: AppBar(), body: const Center(child: CircularProgressIndicator()));

    final images = p.images.isEmpty ? <String?>[null] : p.images;

    return Scaffold(
      backgroundColor: Colors.white,
      body: CustomScrollView(
        slivers: [
          SliverAppBar(
            pinned: true,
            expandedHeight: MediaQuery.of(context).size.width,
            backgroundColor: Colors.white,
            leading: const Padding(padding: EdgeInsets.all(6), child: _CircleBack()),
            flexibleSpace: FlexibleSpaceBar(
              background: Stack(
                fit: StackFit.expand,
                children: [
                  PageView.builder(
                    itemCount: images.length,
                    onPageChanged: (i) => setState(() => _image = i),
                    itemBuilder: (_, i) => i == 0 ? Hero(tag: 'p-${p.id}', child: NetImage(images[i])) : NetImage(images[i]),
                  ),
                  if (images.length > 1)
                    Positioned(
                      bottom: 16,
                      left: 0,
                      right: 0,
                      child: Row(
                        mainAxisAlignment: MainAxisAlignment.center,
                        children: List.generate(
                          images.length,
                          (i) => AnimatedContainer(
                            duration: const Duration(milliseconds: 200),
                            margin: const EdgeInsets.symmetric(horizontal: 3),
                            width: i == _image ? 20 : 7,
                            height: 7,
                            decoration: BoxDecoration(
                              color: i == _image ? AppColors.ink : Colors.white,
                              borderRadius: BorderRadius.circular(99),
                            ),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
            ),
          ),
          SliverToBoxAdapter(
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 20, 20, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(children: [
                    Text((p.brand ?? '').toUpperCase(),
                        style: const TextStyle(color: AppColors.brand, fontWeight: FontWeight.w800, fontSize: 12, letterSpacing: 0.8)),
                    const SizedBox(width: 8),
                    if (p.isFlashDeal) Pill('Flash deal', bg: AppColors.danger, fg: Colors.white),
                    if (p.condition != null && p.condition != 'new') ...[const SizedBox(width: 6), Pill(p.condition!)],
                  ]),
                  const SizedBox(height: 8),
                  Text(p.name, style: const TextStyle(fontSize: 24, fontWeight: FontWeight.w800, letterSpacing: -0.6, height: 1.2)),
                  if (p.rating > 0) ...[
                    const SizedBox(height: 8),
                    Row(children: [
                      const Icon(Icons.star_rounded, color: Color(0xFFF5A524), size: 18),
                      Text(' ${p.rating.toStringAsFixed(1)}', style: const TextStyle(fontWeight: FontWeight.w700)),
                      Text('  (${p.reviewCount} reviews) · ${p.soldCount} sold', style: const TextStyle(color: AppColors.text2)),
                    ]),
                  ],
                  const SizedBox(height: 16),
                  Builder(builder: (_) {
                    final v = p.isVariable ? p.matchVariation(_selected) : null;
                    final price = v?.price ?? p.price;
                    final compare = v?.compareAtPrice ?? p.compareAtPrice;
                    return Wrap(
                      crossAxisAlignment: WrapCrossAlignment.end,
                      spacing: 10,
                      children: [
                        Text(formatPrice(price), style: const TextStyle(fontSize: 28, fontWeight: FontWeight.w800, letterSpacing: -0.8)),
                        if (compare != null && compare > price) ...[
                          Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Text(formatPrice(compare),
                                style: const TextStyle(color: AppColors.text3, decoration: TextDecoration.lineThrough, fontSize: 15)),
                          ),
                          Padding(
                            padding: const EdgeInsets.only(bottom: 4),
                            child: Pill('Save ${formatPrice(compare - price)}',
                                bg: const Color(0xFFE7F8EE), fg: const Color(0xFF0E7A3D)),
                          ),
                        ],
                      ],
                    );
                  }),
                  const SizedBox(height: 14),
                  if (p.isVariable) ...[
                    for (final attr in p.attributes.where((a) => a.variation && a.options.isNotEmpty)) ...[
                      Text(attr.name, style: const TextStyle(fontWeight: FontWeight.w800)),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        runSpacing: 8,
                        children: [
                          for (final opt in attr.options)
                            ChoiceChip(
                              label: Text(opt.label),
                              selected: _selected[attr.name] == opt.value,
                              onSelected: (_) => setState(() => _selected[attr.name] = opt.value),
                              selectedColor: AppColors.brand.withValues(alpha: 0.15),
                              labelStyle: TextStyle(
                                fontWeight: FontWeight.w700,
                                color: _selected[attr.name] == opt.value ? AppColors.brand : AppColors.text,
                              ),
                            ),
                        ],
                      ),
                      const SizedBox(height: 12),
                    ],
                  ],
                  _StockLine(p, variation: p.isVariable ? p.matchVariation(_selected) : null),
                  if (p.highlights.isNotEmpty) ...[
                    const SizedBox(height: 20),
                    for (final h in p.highlights)
                      Padding(
                        padding: const EdgeInsets.only(bottom: 10),
                        child: Row(children: [
                          Container(
                            padding: const EdgeInsets.all(3),
                            decoration: const BoxDecoration(color: AppColors.brand50, shape: BoxShape.circle),
                            child: const Icon(Icons.check_rounded, size: 14, color: AppColors.brand),
                          ),
                          const SizedBox(width: 10),
                          Expanded(child: Text(h)),
                        ]),
                      ),
                  ],
                  const SizedBox(height: 16),
                  _Assurance(warranty: p.warranty),
                  const SizedBox(height: 24),
                  const Text('Overview', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                  const SizedBox(height: 8),
                  Text(p.description.isEmpty ? 'No description yet.' : p.description,
                      style: const TextStyle(color: AppColors.text2, height: 1.6)),
                  if (p.specs.isNotEmpty) ...[
                    const SizedBox(height: 24),
                    const Text('Specifications', style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800)),
                    const SizedBox(height: 6),
                    for (final s in p.specs)
                      Container(
                        padding: const EdgeInsets.symmetric(vertical: 12),
                        decoration: const BoxDecoration(border: Border(bottom: BorderSide(color: AppColors.line))),
                        child: Row(children: [
                          SizedBox(width: 120, child: Text(s.key, style: const TextStyle(color: AppColors.text2))),
                          Expanded(child: Text(s.value, style: const TextStyle(fontWeight: FontWeight.w600))),
                        ]),
                      ),
                  ],
                ],
              ),
            ),
          ),
          if (_related.isNotEmpty) ...[
            const SliverToBoxAdapter(child: SectionHeader('You may also like')),
            SliverToBoxAdapter(
              child: SizedBox(
                height: 292,
                child: ListView.separated(
                  padding: const EdgeInsets.symmetric(horizontal: 16),
                  scrollDirection: Axis.horizontal,
                  itemCount: _related.length,
                  separatorBuilder: (_, _) => const SizedBox(width: 12),
                  itemBuilder: (_, i) => SizedBox(width: 168, child: ProductCard(_related[i])),
                ),
              ),
            ),
          ],
          const SliverToBoxAdapter(child: SizedBox(height: 120)),
        ],
      ),
      bottomNavigationBar: _BuyBar(
        product: p,
        qty: _qty,
        variation: p.isVariable ? p.matchVariation(_selected) : null,
        onQty: (q) => setState(() => _qty = q),
      ),
    );
  }
}

class _CircleBack extends StatelessWidget {
  const _CircleBack();
  @override
  Widget build(BuildContext context) => Material(
        color: Colors.white,
        shape: const CircleBorder(side: BorderSide(color: AppColors.line)),
        child: IconButton(icon: const Icon(Icons.arrow_back_rounded, size: 20), onPressed: () => Navigator.pop(context)),
      );
}

class _StockLine extends StatelessWidget {
  final Product p;
  final ProductVariation? variation;
  const _StockLine(this.p, {this.variation});
  @override
  Widget build(BuildContext context) {
    final stock = variation?.stock ?? p.stock;
    final inStock = p.isVariable ? (variation != null && stock > 0) : p.inStock;
    final low = inStock && stock <= p.lowStockThreshold;
    final (color, text) = !inStock
        ? (AppColors.danger, p.isVariable && variation == null ? 'Select options' : 'Out of stock')
        : low
            ? (AppColors.warning, 'Hurry, only $stock left')
            : (AppColors.success, 'In stock, ready to ship');
    return Row(children: [
      Container(width: 8, height: 8, decoration: BoxDecoration(color: color, shape: BoxShape.circle)),
      const SizedBox(width: 8),
      Text(text, style: TextStyle(color: color, fontWeight: FontWeight.w700, fontSize: 13.5)),
    ]);
  }
}

class _Assurance extends StatelessWidget {
  final String? warranty;
  const _Assurance({this.warranty});
  @override
  Widget build(BuildContext context) {
    final rows = [
      (Icons.local_shipping_outlined, 'Free delivery above GH₵1,500'),
      (Icons.verified_user_outlined, warranty ?? 'Warranty included'),
      (Icons.replay_rounded, '7-day returns on eligible items'),
    ];
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(color: AppColors.bg, borderRadius: BorderRadius.circular(16)),
      child: Column(
        children: [
          for (final (icon, text) in rows)
            Padding(
              padding: const EdgeInsets.symmetric(vertical: 6),
              child: Row(children: [
                Icon(icon, color: AppColors.brand, size: 20),
                const SizedBox(width: 12),
                Expanded(child: Text(text, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 13.5))),
              ]),
            ),
        ],
      ),
    );
  }
}

class _BuyBar extends StatelessWidget {
  final Product product;
  final int qty;
  final ProductVariation? variation;
  final ValueChanged<int> onQty;
  const _BuyBar({required this.product, required this.qty, required this.onQty, this.variation});

  @override
  Widget build(BuildContext context) {
    final p = product;
    final stock = variation?.stock ?? p.stock;
    final canBuy = p.isVariable ? (variation != null && stock > 0) : p.inStock;
    return Container(
      padding: EdgeInsets.fromLTRB(16, 12, 16, 12 + MediaQuery.of(context).padding.bottom),
      decoration: const BoxDecoration(color: Colors.white, border: Border(top: BorderSide(color: AppColors.line))),
      child: Row(
        children: [
          Container(
            height: 54,
            decoration: BoxDecoration(borderRadius: BorderRadius.circular(14), border: Border.all(color: AppColors.line)),
            child: Row(children: [
              IconButton(onPressed: qty > 1 ? () => onQty(qty - 1) : null, icon: const Icon(Icons.remove_rounded, size: 18)),
              Text('$qty', style: const TextStyle(fontWeight: FontWeight.w800)),
              IconButton(onPressed: canBuy && qty < stock ? () => onQty(qty + 1) : null, icon: const Icon(Icons.add_rounded, size: 18)),
            ]),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: FilledButton(
              style: FilledButton.styleFrom(backgroundColor: AppColors.ink),
              onPressed: canBuy
                  ? () {
                      context.read<CartState>().add(p, qty, variation);
                      showAddedSnack(context, p.name);
                    }
                  : null,
              child: Text(canBuy ? 'Add to cart' : (p.isVariable && variation == null ? 'Select options' : 'Out of stock')),
            ),
          ),
          if (canBuy) ...[
            const SizedBox(width: 10),
            IconButton.filled(
              style: IconButton.styleFrom(
                backgroundColor: AppColors.brand,
                fixedSize: const Size(54, 54),
                shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
              ),
              onPressed: () {
                context.read<CartState>().add(p, qty, variation);
                Navigator.of(context).push(MaterialPageRoute(builder: (_) => const CartScreen(standalone: true)));
              },
              icon: const Icon(Icons.flash_on_rounded, color: Colors.white),
              tooltip: 'Buy now',
            ),
          ],
        ],
      ),
    );
  }
}
