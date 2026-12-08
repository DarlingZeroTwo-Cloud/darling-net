import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final prefs = await SharedPreferences.getInstance();
  runApp(DarlingApp(prefs: prefs));
}

class DarlingApp extends StatelessWidget {
  final SharedPreferences prefs;
  const DarlingApp({super.key, required this.prefs});

  @override
  Widget build(BuildContext context) {
    final scheme = ColorScheme.fromSeed(seedColor: const Color(0xFF6750A4));
    return MaterialApp(
      title: 'DarlingNet',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(useMaterial3: true, colorScheme: scheme),
      darkTheme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
            seedColor: const Color(0xFF6750A4), brightness: Brightness.dark),
      ),
      themeMode: ThemeMode.system,
      home: HomePage(prefs: prefs),
    );
  }
}

class HomePage extends StatefulWidget {
  final SharedPreferences prefs;
  const HomePage({super.key, required this.prefs});
  @override
  State<HomePage> createState() => _HomePageState();
}

class _HomePageState extends State<HomePage> {
  int _index = 0;
  late final StatusPage _status;
  late final PeersPage _peers;
  late final TrafficPage _traffic;
  late final SettingsPage _settings;

  @override
  void initState() {
    super.initState();
    _status = StatusPage(prefs: widget.prefs);
    _peers = PeersPage(prefs: widget.prefs);
    _traffic = TrafficPage(prefs: widget.prefs);
    _settings = SettingsPage(prefs: widget.prefs, onChanged: () => setState(() {}));
  }

  @override
  Widget build(BuildContext context) {
    final pages = [_status, _peers, _traffic, _settings];
    return Scaffold(
      appBar: AppBar(title: const Text('DarlingNet'), centerTitle: false),
      body: pages[_index],
      bottomNavigationBar: NavigationBar(
        selectedIndex: _index,
        onDestinationSelected: (i) => setState(() => _index = i),
        destinations: const [
          NavigationDestination(icon: Icon(Icons.lan_outlined), label: '状态'),
          NavigationDestination(icon: Icon(Icons.group_outlined), label: '对端'),
          NavigationDestination(icon: Icon(Icons.swap_vert), label: '流量'),
          NavigationDestination(
              icon: Icon(Icons.settings_outlined), label: '设置'),
        ],
      ),
    );
  }
}

// 读写配置的辅助（shared_preferences）
extension PrefsX on SharedPreferences {
  String get hub => getString('hub') ?? 'ws://192.168.1.1:8080/signal';
  String get room => getString('room') ?? 'darling';
  String get token => getString('token') ?? '';
  String get deviceName => getString('device_name') ?? '';
  String get virtualIP => getString('virtual_ip') ?? '';
  int get mtu => getInt('mtu') ?? 1420;
  bool get powerSave => getBool('power_save') ?? false;
}

// ───────────────────────── 状态页 ─────────────────────────
class StatusPage extends StatelessWidget {
  final SharedPreferences prefs;
  const StatusPage({super.key, required this.prefs});

  @override
  Widget build(BuildContext context) {
    final connected = prefs.getString('virtual_ip')?.isNotEmpty ?? false;
    final vip = prefs.getString('virtual_ip') ?? '未分配';
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(20),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(children: [
                  Icon(connected ? Icons.check_circle : Icons.power_off,
                      color: connected ? Colors.green : Colors.grey),
                  const SizedBox(width: 10),
                  Text(connected ? '已连接' : '未连接',
                      style: Theme.of(context).textTheme.titleLarge),
                ]),
                const SizedBox(height: 12),
                ListTile(
                  leading: const Icon(Icons.badge_outlined),
                  title: const Text('本机虚拟 IP'),
                  subtitle: Text(vip),
                ),
                ListTile(
                  leading: const Icon(Icons.devices),
                  title: const Text('设备名'),
                  subtitle: Text(prefs.getString('device_name') ?? '(自动)'),
                ),
                const SizedBox(height: 8),
                FilledButton.icon(
                  onPressed: () {},
                  icon: Icon(connected ? Icons.link_off : Icons.link),
                  label: Text(connected ? '断开' : '连接'),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

// ───────────────────────── 对端页（动态，无硬编码） ─────────────────────────
class PeersPage extends StatelessWidget {
  final SharedPreferences prefs;
  const PeersPage({super.key, required this.prefs});

  @override
  Widget build(BuildContext context) {
    // 对端列表由本机 darling-net 守护进程提供；此处先展示空态。
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        Card(
          child: Padding(
            padding: const EdgeInsets.all(40),
            child: Column(children: [
              Icon(Icons.group_outlined, size: 48, color: Colors.grey),
              const SizedBox(height: 8),
              const Text('暂无对端'),
              const SizedBox(height: 4),
              const Text('连接组网后，对端会自动出现在这里',
                  style: TextStyle(fontSize: 13, color: Colors.grey)),
            ]),
          ),
        ),
      ],
    );
  }
}

// ───────────────────────── 流量页 ─────────────────────────
class TrafficPage extends StatelessWidget {
  final SharedPreferences prefs;
  const TrafficPage({super.key, required this.prefs});
  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        _card(context, Icons.upload, '上行', '—', '累计 —'),
        _card(context, Icons.download, '下行', '—', '累计 —'),
      ],
    );
  }

  Widget _card(BuildContext context, IconData icon, String label, String rate,
      String total) {
    return Card(
      child: ListTile(
        leading: Icon(icon, size: 32),
        title: Text(label),
        subtitle: Text(total),
        trailing: Text(rate, style: Theme.of(context).textTheme.titleMedium),
      ),
    );
  }
}

// ───────────────────────── 设置页（全部可编辑） ─────────────────────────
class SettingsPage extends StatefulWidget {
  final SharedPreferences prefs;
  final VoidCallback onChanged;
  const SettingsPage({super.key, required this.prefs, required this.onChanged});
  @override
  State<SettingsPage> createState() => _SettingsPageState();
}

class _SettingsPageState extends State<SettingsPage> {
  late final TextEditingController _hub;
  late final TextEditingController _room;
  late final TextEditingController _token;
  late final TextEditingController _name;
  late final TextEditingController _vip;
  bool _powerSave = false;
  bool _dirty = false;

  @override
  void initState() {
    super.initState();
    final p = widget.prefs;
    _hub = TextEditingController(text: p.getString('hub') ?? '');
    _room = TextEditingController(text: p.getString('room') ?? '');
    _token = TextEditingController(text: p.getString('token') ?? '');
    _name = TextEditingController(text: p.getString('device_name') ?? '');
    _vip = TextEditingController(text: p.getString('virtual_ip') ?? '');
    _powerSave = p.getBool('power_save') ?? false;
  }

  @override
  void dispose() {
    _hub.dispose();
    _room.dispose();
    _token.dispose();
    _name.dispose();
    _vip.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    final p = widget.prefs;
    await p.setString('hub', _hub.text.trim());
    await p.setString('room', _room.text.trim());
    await p.setString('token', _token.text.trim());
    await p.setString('device_name', _name.text.trim());
    await p.setString('virtual_ip', _vip.text.trim());
    await p.setBool('power_save', _powerSave);
    setState(() => _dirty = false);
    widget.onChanged();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('设置已保存')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        _field('信令地址 (Hub)', _hub, Icons.hub_outlined,
            hint: 'ws://192.168.1.1:8080/signal'),
        _field('房间 ID', _room, Icons.meeting_room_outlined),
        _field('Token', _token, Icons.key_outlined, obscure: true),
        _field('设备名称', _name, Icons.devices, hint: '留空自动取本机名'),
        _field('虚拟 IP（可选）', _vip, Icons.badge_outlined,
            hint: '留空自动分配'),
        SwitchListTile(
          title: const Text('省流模式'),
          subtitle: const Text('空闲隧道进入睡眠，降低 CPU 占用'),
          value: _powerSave,
          onChanged: (v) {
            setState(() {
              _powerSave = v;
              _dirty = true;
            });
          },
        ),
        const SizedBox(height: 12),
        FilledButton.icon(
          onPressed: _dirty ? _save : null,
          icon: const Icon(Icons.save_outlined),
          label: const Text('保存设置'),
        ),
      ],
    );
  }

  Widget _field(String label, TextEditingController ctrl, IconData icon,
      {bool obscure = false, String? hint}) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: TextField(
        controller: ctrl,
        obscureText: obscure,
        decoration: InputDecoration(
          labelText: label,
          hintText: hint,
          prefixIcon: Icon(icon),
          border: const OutlineInputBorder(),
        ),
        onChanged: (_) => setState(() => _dirty = true),
      ),
    );
  }
}
